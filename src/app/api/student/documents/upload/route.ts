import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { putFile, removeFile } from "@/lib/storage";
import { LEGACY_ENROLLMENT_DOC_TYPES } from "@/lib/enrollment-docs";
import { documentLabel, writeAuditLog } from "@/lib/audit";

// Folder per document type (English for storage compatibility)
const folderMap: Record<string, string> = {
  INTENT_CONFIRM: "intent-confirm",
  INTENT_WAIVE: "intent-waive",
  FEE_PAYMENT: "fee-payment",
  FEE_EXEMPT: "fee-exempt",
  ENROLLMENT_CONFIRM: "enrollment-confirm",
  ENROLLMENT_CONTRACT: "enrollment-contract",
  SCHOOL_TRANSFER: "school-transfer",
};

const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png", "webp"];
const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const type = formData.get("type") as string | null;

  if (!file || !type) {
    return NextResponse.json({ error: "Missing file or type" }, { status: 400 });
  }
  if (!folderMap[type]) {
    return NextResponse.json({ error: "ประเภทเอกสารไม่ถูกต้อง" }, { status: 400 });
  }
  if ((LEGACY_ENROLLMENT_DOC_TYPES as readonly string[]).includes(type)) {
    return NextResponse.json({ error: "เอกสารนี้ไม่ต้องแนบแล้ว ให้กรอกที่โรงเรียนในวันมอบตัว" }, { status: 400 });
  }
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) {
    return NextResponse.json({ error: "รองรับเฉพาะไฟล์ PDF, JPG, PNG หรือ WEBP" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "ไฟล์ต้องมีขนาดไม่เกิน 10 MB" }, { status: 400 });
  }

  const studentId = parseInt(session.user.id);
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { nationalId: true, documentReview: { select: { status: true, revisionDocTypes: true } } },
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }
  // Round-two documents are locked once approved, unless staff asked for this one again
  const review = student.documentReview;
  if (review?.status === "APPROVED" && type in ROUND2_TYPES) {
    return NextResponse.json({ error: "เอกสารผ่านการตรวจสอบแล้ว แก้ไขไม่ได้" }, { status: 409 });
  }

  const filePath = `documents/${folderMap[type]}/${student.nationalId}.${ext}`;
  const uploadError = await putFile(filePath, await file.arrayBuffer(), file.type);
  if (uploadError) {
    return NextResponse.json({ error: uploadError }, { status: 500 });
  }

  // Store the relative path, not a full URL
  const existing = await prisma.document.findFirst({ where: { studentId, type: type as never } });
  const doc = existing
    ? await prisma.document.update({ where: { id: existing.id }, data: { fileUrl: filePath, uploadedAt: new Date() } })
    : await prisma.document.create({ data: { studentId, type: type as never, fileUrl: filePath } });
  if (existing?.fileUrl && existing.fileUrl !== filePath) await removeFile(existing.fileUrl);

  await writeAuditLog({
    userId: studentId,
    userRole: "student",
    action: existing ? "REPLACE_DOCUMENT" : "UPLOAD_DOCUMENT",
    targetTable: "Document",
    targetId: studentId,
    oldValue: existing ? { document: documentLabel(type), file: existing.fileUrl, uploadedAt: existing.uploadedAt } : null,
    newValue: { document: documentLabel(type), file: doc.fileUrl, uploadedAt: doc.uploadedAt },
  });

  return NextResponse.json(doc, { status: existing ? 200 : 201 });
}

const ROUND2_TYPES = { INTENT_CONFIRM: 1, INTENT_WAIVE: 1, FEE_PAYMENT: 1, FEE_EXEMPT: 1 };
