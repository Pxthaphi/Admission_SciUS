import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  buildTemplate, digits, ImportFileError, parseDate, parseEmail, parsePhone, parsePrefix,
  parseProvince, readSheet, xlsxResponse, type ImportRowResult, type SheetColumn,
} from "@/lib/sheet-import";

/* Bulk add or update students from .xlsx / .csv. Matched on national ID: a new ID creates the
   student, a known one updates only the cells that are filled in. */

const COLUMNS: SheetColumn[] = [
  { key: "nationalId", header: "เลขบัตรประชาชน", aliases: ["เลขประจำตัวประชาชน", "nationalId"], required: true, text: true, width: 18, note: "13 หลัก ใช้จับคู่กับนักเรียนที่มีอยู่แล้ว" },
  { key: "examId", header: "เลขประจำตัวสอบ", aliases: ["เลขผู้สอบ", "เลขที่สมัคร", "examId"], text: true, width: 16, note: "ต้องไม่ซ้ำกับนักเรียนคนอื่น" },
  { key: "prefix", header: "คำนำหน้า", aliases: ["prefix"], width: 11, note: "นาย, นางสาว, เด็กชาย, เด็กหญิง (หรือ ด.ช., ด.ญ., น.ส.)" },
  { key: "firstName", header: "ชื่อ", aliases: ["firstName"], required: true, width: 16 },
  { key: "lastName", header: "นามสกุล", aliases: ["lastName"], required: true, width: 18 },
  { key: "dateOfBirth", header: "วันเกิด", aliases: ["dateOfBirth"], text: true, width: 13, note: "วว/ดด/ปปปป เป็น พ.ศ. หรือ ค.ศ. ก็ได้ เช่น 15/03/2554" },
  { key: "school", header: "โรงเรียน", aliases: ["โรงเรียนเดิม", "school"], width: 26 },
  { key: "province", header: "จังหวัด", aliases: ["จังหวัดของโรงเรียน", "province"], width: 14, note: "จังหวัดที่ตั้งโรงเรียน" },
  { key: "phone", header: "โทรศัพท์", aliases: ["เบอร์โทร", "โทรศัพท์มือถือ", "phone"], text: true, width: 13 },
  { key: "email", header: "อีเมล", aliases: ["email"], width: 24 },
];

type Fields = {
  nationalId: string; examId: string | null; prefix: string | null; firstName: string; lastName: string;
  dateOfBirth: string | null; school: string | null; province: string | null; phone: string | null; email: string | null;
};

async function requireSuperAdmin() {
  const session = await auth();
  if (!session || session.user.role === "student") {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if ((session.user as { adminRole?: string }).adminRole !== "SUPER_ADMIN") {
    return { error: NextResponse.json({ error: "เฉพาะ Super Admin เท่านั้นที่นำเข้านักเรียนได้" }, { status: 403 }) };
  }
  return { session };
}

/** Template download */
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;
  const buf = await buildTemplate({
    sheetName: "นักเรียน",
    columns: COLUMNS,
    rows: [{
      nationalId: "1234567890123", examId: "69001", prefix: "เด็กชาย", firstName: "ตัวอย่าง", lastName: "ใจดี",
      dateOfBirth: "15/03/2554", school: "โรงเรียนตัวอย่าง", province: "สงขลา", phone: "0812345678", email: "",
    }],
    notes: [
      "แถวที่ 2 เป็นตัวอย่าง ลบออกก่อนอัปโหลด",
      "ถ้าเลขบัตรประชาชนมีในระบบแล้ว จะอัปเดตเฉพาะช่องที่กรอก ช่องที่เว้นว่างจะคงค่าเดิมไว้",
    ],
  });
  return xlsxResponse(buf, "template-นักเรียน.xlsx");
}

/** Preview (mode=preview) or import (mode=commit) an uploaded file */
export async function POST(req: NextRequest) {
  const { session, error } = await requireSuperAdmin();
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

  // Parse every row
  const parsed = sheet.map(({ rowNo, cells }) => {
    const errors: string[] = [];
    const tryParse = <T,>(fn: () => T): T | null => {
      try { return fn(); } catch (e) { errors.push((e as Error).message); return null; }
    };
    const nationalId = digits(cells.nationalId);
    if (nationalId.length !== 13) errors.push(cells.nationalId ? `เลขบัตรประชาชน "${cells.nationalId}" ต้องมี 13 หลัก` : "ไม่มีเลขบัตรประชาชน");
    if (!cells.firstName) errors.push("ไม่มีชื่อ");
    if (!cells.lastName) errors.push("ไม่มีนามสกุล");
    const fields: Fields = {
      nationalId,
      examId: cells.examId || null,
      prefix: tryParse(() => parsePrefix(cells.prefix)),
      firstName: cells.firstName,
      lastName: cells.lastName,
      dateOfBirth: tryParse(() => parseDate(cells.dateOfBirth)),
      school: cells.school || null,
      province: tryParse(() => parseProvince(cells.province)),
      phone: tryParse(() => parsePhone(cells.phone)),
      email: tryParse(() => parseEmail(cells.email)),
    };
    return { rowNo, fields, errors };
  });

  // Duplicates inside the file
  const seenId = new Map<string, number>();
  const seenExam = new Map<string, number>();
  for (const r of parsed) {
    const { nationalId, examId } = r.fields;
    if (nationalId.length === 13) {
      if (seenId.has(nationalId)) r.errors.push(`เลขบัตรประชาชนซ้ำกับแถว ${seenId.get(nationalId)}`);
      else seenId.set(nationalId, r.rowNo);
    }
    if (examId) {
      if (seenExam.has(examId)) r.errors.push(`เลขประจำตัวสอบซ้ำกับแถว ${seenExam.get(examId)}`);
      else seenExam.set(examId, r.rowNo);
    }
  }

  // Against the database
  const existing = await prisma.student.findMany({
    where: {
      OR: [
        { nationalId: { in: [...seenId.keys()] } },
        { examId: { in: [...seenExam.keys()] } },
      ],
    },
    select: { id: true, nationalId: true, examId: true, prefix: true, firstName: true, lastName: true, dateOfBirth: true, school: true, province: true, phone: true, email: true },
  });
  const byNationalId = new Map(existing.map((s) => [s.nationalId, s]));
  const byExamId = new Map(existing.filter((s) => s.examId).map((s) => [s.examId!, s]));

  const results: (ImportRowResult & { fields: Fields; changes?: Record<string, unknown>; studentId?: number })[] = parsed.map((r) => {
    const f = r.fields;
    const label = `${f.prefix ?? ""}${f.firstName} ${f.lastName}`.trim() || "-";
    const current = byNationalId.get(f.nationalId);
    if (f.examId) {
      const holder = byExamId.get(f.examId);
      if (holder && holder.nationalId !== f.nationalId) {
        r.errors.push(`เลขประจำตัวสอบ ${f.examId} เป็นของ ${holder.firstName} ${holder.lastName} อยู่แล้ว`);
      }
    }
    const base = { rowNo: r.rowNo, label, sub: f.nationalId || undefined, fields: f };
    if (r.errors.length) return { ...base, action: "error" as const, errors: r.errors };
    if (!current) return { ...base, action: "create" as const, errors: [] };

    // Update: only filled cells that differ
    const changes: Record<string, unknown> = {};
    const dob = current.dateOfBirth ? current.dateOfBirth.toISOString().slice(0, 10) : null;
    for (const key of ["examId", "prefix", "firstName", "lastName", "school", "province", "phone", "email"] as const) {
      if (f[key] && f[key] !== current[key]) changes[key] = f[key];
    }
    if (f.dateOfBirth && f.dateOfBirth !== dob) changes.dateOfBirth = f.dateOfBirth;
    const n = Object.keys(changes).length;
    return n
      ? { ...base, action: "update" as const, errors: [], changes, studentId: current.id, sub: `${f.nationalId} · แก้ ${n} ช่อง` }
      : { ...base, action: "unchanged" as const, errors: [] };
  });

  const toCreate = results.filter((r) => r.action === "create");
  const toUpdate = results.filter((r) => r.action === "update");

  if (commit) {
    const toDate = (s: string | null) => (s ? new Date(`${s}T00:00:00.000Z`) : null);
    if (toCreate.length) {
      await prisma.$transaction(async (tx) => {
        await tx.student.createMany({
          data: toCreate.map(({ fields: f }) => ({ ...f, dateOfBirth: toDate(f.dateOfBirth) })),
        });
        const created = await tx.student.findMany({
          where: { nationalId: { in: toCreate.map((r) => r.fields.nationalId) } },
          select: { id: true },
        });
        const ids = created.map((s) => ({ studentId: s.id }));
        // The same records a student gets when added one at a time
        await tx.documentReview.createMany({ data: ids, skipDuplicates: true });
        await tx.examEligibility.createMany({ data: ids, skipDuplicates: true });
        await tx.examResult.createMany({ data: ids, skipDuplicates: true });
      }, { timeout: 60_000 });
    }
    if (toUpdate.length) {
      await prisma.$transaction(
        toUpdate.map((r) => {
          const { dateOfBirth, ...rest } = r.changes!;
          return prisma.student.update({
            where: { id: r.studentId! },
            data: { ...rest, ...(dateOfBirth ? { dateOfBirth: toDate(dateOfBirth as string) } : {}) },
          });
        }),
      );
    }
    if (toCreate.length || toUpdate.length) {
      await writeAuditLog({
        userId: parseInt(session!.user.id),
        userRole: session!.user.role,
        action: "IMPORT_STUDENTS",
        targetTable: "Student",
        targetId: 0,
        newValue: {
          "ไฟล์": file.name,
          "เพิ่มใหม่": toCreate.length,
          "อัปเดต": toUpdate.length,
          _created: toCreate.map((r) => r.fields.nationalId),
          _updated: toUpdate.map((r) => ({ nationalId: r.fields.nationalId, changes: r.changes })),
        },
      });
    }
  }

  return NextResponse.json({
    committed: commit,
    summary: {
      total: results.length,
      create: toCreate.length,
      update: toUpdate.length,
      unchanged: results.filter((r) => r.action === "unchanged").length,
      error: results.filter((r) => r.action === "error").length,
    },
    rows: results.map(({ rowNo, label, sub, action, errors }) => ({ rowNo, label, sub, action, errors })),
  });
}
