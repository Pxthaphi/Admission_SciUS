import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { isViewer } from "@/lib/utils";
import {
  buildTemplate, digits, ImportFileError, readSheet, xlsxResponse, type ImportRowResult, type SheetColumn,
} from "@/lib/sheet-import";

/* Bulk set exam rooms and seats from .xlsx / .csv. A row finds its student by exam ID, or by
   national ID when the exam ID is blank. Rows with both room and seat blank are skipped. */

const COLUMNS: SheetColumn[] = [
  { key: "examId", header: "เลขประจำตัวสอบ", aliases: ["เลขผู้สอบ", "examId"], text: true, width: 16, note: "ใช้จับคู่นักเรียน (ถ้าเว้นว่าง จะใช้เลขบัตรประชาชนแทน)" },
  { key: "nationalId", header: "เลขบัตรประชาชน", aliases: ["เลขประจำตัวประชาชน", "nationalId"], text: true, width: 18 },
  { key: "name", header: "ชื่อ-สกุล", aliases: ["ชื่อ"], width: 28, note: "ไว้ดูเท่านั้น ระบบไม่ได้อ่านคอลัมน์นี้" },
  { key: "school", header: "โรงเรียน", width: 26, note: "ไว้ดูเท่านั้น" },
  { key: "roomNumber", header: "ห้องสอบ", aliases: ["ห้อง", "roomNumber"], required: true, text: true, width: 12 },
  { key: "seatNumber", header: "เลขที่นั่งสอบ", aliases: ["เลขที่นั่ง", "ที่นั่ง", "seatNumber"], required: true, text: true, width: 13 },
];

async function requireEditor() {
  const session = await auth();
  if (!session || session.user.role === "student") {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (isViewer(session)) {
    return { error: NextResponse.json({ error: "Viewer ไม่มีสิทธิ์แก้ไขข้อมูล" }, { status: 403 }) };
  }
  return { session };
}

const eligibleStudents = () =>
  prisma.student.findMany({
    where: { examEligibility: { status: "ELIGIBLE" } },
    include: { examRoom: true },
    orderBy: [{ examId: "asc" }, { id: "asc" }],
  });

/** Template, prefilled with every eligible student and the room they have now */
export async function GET() {
  const { error } = await requireEditor();
  if (error) return error;
  const students = await eligibleStudents();
  const buf = await buildTemplate({
    sheetName: "ห้องสอบ",
    columns: COLUMNS,
    rows: students.map((s) => ({
      examId: s.examId ?? "",
      nationalId: s.nationalId,
      name: `${s.prefix ?? ""}${s.firstName} ${s.lastName}`,
      school: s.school ?? "",
      roomNumber: s.examRoom?.roomNumber ?? "",
      seatNumber: s.examRoom?.seatNumber ?? "",
    })),
    notes: [
      "รายชื่อในไฟล์คือนักเรียนที่มีสิทธิ์สอบ ณ วันที่ดาวน์โหลด กรอกห้องสอบและเลขที่นั่งสอบแล้วอัปโหลดกลับ",
      "แถวที่เว้นว่างทั้งห้องสอบและเลขที่นั่งสอบ จะถูกข้าม (ไม่ลบห้องเดิม)",
      "ห้องสอบ + เลขที่นั่งสอบ ต้องไม่ซ้ำกัน",
    ],
  });
  return xlsxResponse(buf, "template-ห้องสอบ.xlsx");
}

/** Preview (mode=preview) or import (mode=commit) an uploaded file */
export async function POST(req: NextRequest) {
  const { session, error } = await requireEditor();
  if (error) return error;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const commit = form?.get("mode") === "commit";
  if (!(file instanceof File)) return NextResponse.json({ error: "ไม่พบไฟล์" }, { status: 400 });

  let sheet;
  try {
    sheet = await readSheet(file, COLUMNS);
  } catch (e) {
    if (e instanceof ImportFileError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }

  const students = await prisma.student.findMany({
    include: { examRoom: true, examEligibility: { select: { status: true } } },
  });
  const byExamId = new Map(students.filter((s) => s.examId).map((s) => [s.examId!.toLowerCase(), s]));
  const byNationalId = new Map(students.map((s) => [s.nationalId, s]));

  type Row = ImportRowResult & { studentId?: number; roomNumber: string; seatNumber: string; old?: { roomNumber: string; seatNumber: string } };
  const seenStudent = new Map<number, number>();

  const results: Row[] = sheet.map(({ rowNo, cells }) => {
    const roomNumber = cells.roomNumber;
    const seatNumber = cells.seatNumber;
    const errors: string[] = [];
    const nid = digits(cells.nationalId);
    const s = cells.examId ? byExamId.get(cells.examId.toLowerCase()) : nid ? byNationalId.get(nid) : undefined;
    const label = s ? `${s.prefix ?? ""}${s.firstName} ${s.lastName}` : cells.name || "-";
    const sub = [s?.examId ?? cells.examId, roomNumber && `ห้อง ${roomNumber}`, seatNumber && `ที่นั่ง ${seatNumber}`].filter(Boolean).join(" · ");
    const base = { rowNo, label, sub, roomNumber, seatNumber };

    if (!roomNumber && !seatNumber) return { ...base, action: "skip" as const, errors: [] };

    if (!cells.examId && !nid) errors.push("ไม่มีเลขประจำตัวสอบหรือเลขบัตรประชาชน");
    else if (!s) errors.push(cells.examId ? `ไม่พบเลขประจำตัวสอบ ${cells.examId}` : `ไม่พบเลขบัตรประชาชน ${cells.nationalId}`);
    else {
      if (s.examEligibility?.status !== "ELIGIBLE") errors.push("นักเรียนคนนี้ยังไม่มีสิทธิ์สอบ");
      if (seenStudent.has(s.id)) errors.push(`นักเรียนซ้ำกับแถว ${seenStudent.get(s.id)}`);
      else seenStudent.set(s.id, rowNo);
    }
    if (!roomNumber) errors.push("ไม่มีห้องสอบ");
    if (!seatNumber) errors.push("ไม่มีเลขที่นั่งสอบ");
    if (roomNumber.length > 50 || seatNumber.length > 50) errors.push("ห้องสอบหรือเลขที่นั่งยาวเกินไป");

    if (errors.length || !s) return { ...base, action: "error" as const, errors };
    const old = s.examRoom ? { roomNumber: s.examRoom.roomNumber, seatNumber: s.examRoom.seatNumber } : undefined;
    const same = old && old.roomNumber === roomNumber && old.seatNumber === seatNumber;
    return { ...base, studentId: s.id, old, action: same ? ("unchanged" as const) : old ? ("update" as const) : ("create" as const), errors: [] };
  });

  // Each room + seat once, after the import: rows in the file, plus rooms kept by students not in it
  const seatKey = (room: string, seat: string) => `${room.trim().toLowerCase()}|${seat.trim().toLowerCase()}`;
  const taken = new Map<string, string>();
  for (const s of students) {
    if (s.examRoom && !seenStudent.has(s.id)) taken.set(seatKey(s.examRoom.roomNumber, s.examRoom.seatNumber), `${s.firstName} ${s.lastName} (มีอยู่แล้วในระบบ)`);
  }
  for (const r of results) {
    if (r.action === "skip" || !r.studentId) continue;
    const k = seatKey(r.roomNumber, r.seatNumber);
    const holder = taken.get(k);
    if (holder) {
      r.errors.push(`ห้อง ${r.roomNumber} ที่นั่ง ${r.seatNumber} ซ้ำกับ ${holder}`);
      r.action = "error";
    } else taken.set(k, `แถว ${r.rowNo}`);
  }

  const toWrite = results.filter((r) => r.action === "create" || r.action === "update");

  if (commit && toWrite.length) {
    const adminId = parseInt(session!.user.id);
    await prisma.$transaction(
      toWrite.map((r) =>
        prisma.examRoom.upsert({
          where: { studentId: r.studentId! },
          create: { studentId: r.studentId!, roomNumber: r.roomNumber, seatNumber: r.seatNumber, updatedBy: adminId },
          update: { roomNumber: r.roomNumber, seatNumber: r.seatNumber, updatedBy: adminId },
        }),
      ),
    );
    await writeAuditLog({
      userId: adminId,
      userRole: session!.user.role,
      action: "IMPORT_EXAM_ROOMS",
      targetTable: "ExamRoom",
      targetId: 0,
      newValue: {
        "ไฟล์": file.name,
        "จัดห้องใหม่": toWrite.filter((r) => r.action === "create").length,
        "เปลี่ยนห้อง": toWrite.filter((r) => r.action === "update").length,
        _rows: toWrite.map((r) => ({ studentId: r.studentId, old: r.old ?? null, roomNumber: r.roomNumber, seatNumber: r.seatNumber })),
      },
    });
  }

  return NextResponse.json({
    committed: commit,
    summary: {
      total: results.length,
      create: results.filter((r) => r.action === "create").length,
      update: results.filter((r) => r.action === "update").length,
      unchanged: results.filter((r) => r.action === "unchanged").length,
      skip: results.filter((r) => r.action === "skip").length,
      error: results.filter((r) => r.action === "error").length,
    },
    rows: results.map(({ rowNo, label, sub, action, errors }) => ({ rowNo, label, sub, action, errors })),
  });
}
