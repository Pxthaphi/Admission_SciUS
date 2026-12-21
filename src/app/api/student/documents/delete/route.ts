import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { removeFile } from "@/lib/storage";
import { documentLabel, writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const studentId = parseInt(session.user.id);
  const { type } = await req.json();

  const doc = await prisma.document.findFirst({
    where: { studentId, type },
  });

  if (!doc) {
    return NextResponse.json({ error: "ไม่พบเอกสาร" }, { status: 404 });
  }

  await removeFile(doc.fileUrl);

  await prisma.document.delete({ where: { id: doc.id } });

  await writeAuditLog({
    userId: studentId,
    userRole: "student",
    action: "DELETE_DOCUMENT",
    targetTable: "Document",
    targetId: studentId,
    oldValue: { document: documentLabel(doc.type), file: doc.fileUrl, uploadedAt: doc.uploadedAt },
  });

  return NextResponse.json({ success: true });
}
