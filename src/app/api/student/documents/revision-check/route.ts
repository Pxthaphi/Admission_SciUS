import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { effectiveFeeOption, effectiveIntent, round2Complete, round2DocTypes } from "@/lib/round2";

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const studentId = parseInt(session.user.id);

  const docReview = await prisma.documentReview.findUnique({
    where: { studentId },
    select: { status: true, revisionDocTypes: true, remark: true },
  });

  return NextResponse.json({
    status: docReview?.status || "PENDING",
    revisionDocTypes: docReview?.revisionDocTypes || [],
    remark: docReview?.remark || null,
  });
}

// POST: After student re-uploads all revision docs, reset status to PENDING
export async function POST() {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const studentId = parseInt(session.user.id);

  const [docReview, documents, student] = await Promise.all([
    prisma.documentReview.findUnique({
      where: { studentId },
      select: { id: true, status: true, revisionDocTypes: true, reviewedAt: true },
    }),
    prisma.document.findMany({
      where: { studentId },
      select: { type: true, uploadedAt: true },
    }),
    prisma.student.findUnique({ where: { id: studentId }, select: { intentStatus: true, feeOption: true } }),
  ]);

  if (!docReview || docReview.status !== "REVISION") {
    return NextResponse.json({ error: "Not in revision status" }, { status: 400 });
  }

  // The student's current choices must be complete, and every file staff sent back that
  // those choices still need must have been uploaded again since the review. (A file the
  // student no longer needs, e.g. a slip after switching to an exemption, is not waited for.)
  const uploaded = documents.map((d) => d.type as string);
  const intent = effectiveIntent(student?.intentStatus, uploaded);
  const fee = effectiveFeeOption(student?.feeOption, uploaded);
  const needed = round2DocTypes(intent, fee, uploaded);
  const since = docReview.reviewedAt?.getTime() ?? 0;
  const allRevisionDocsUploaded =
    round2Complete(intent, fee, uploaded) &&
    (docReview.revisionDocTypes || [])
      .filter((t) => needed.includes(t))
      .every((t) => documents.some((d) => d.type === t && d.uploadedAt.getTime() > since));

  if (!allRevisionDocsUploaded) {
    return NextResponse.json({ error: "Not all revision documents uploaded" }, { status: 400 });
  }

  // Reset to PENDING
  await prisma.documentReview.update({
    where: { id: docReview.id },
    data: {
      status: "PENDING",
      revisionDocTypes: [],
    },
  });

  return NextResponse.json({ success: true, message: "Status reset to PENDING" });
}
