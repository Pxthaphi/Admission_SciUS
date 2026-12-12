import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { effectiveFeeOption, effectiveIntent } from "@/lib/round2";
import { ENROLLMENT_DOC_TYPES } from "@/lib/enrollment-docs";

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const studentId = parseInt(session.user.id);

  const [student, docReview, eligibility, examResult, documents, enrollment, enrollDocs, examRoom] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId }, select: { intentStatus: true, feeOption: true } }),
    prisma.documentReview.findUnique({ where: { studentId } }) as any,
    prisma.examEligibility.findUnique({ where: { studentId } }),
    prisma.examResult.findUnique({ where: { studentId } }),
    prisma.document.findMany({ where: { studentId }, select: { type: true } }),
    prisma.enrollment.findUnique({ where: { studentId } }) as any,
    prisma.document.count({
      where: {
        studentId,
        type: { in: [...ENROLLMENT_DOC_TYPES] },
      },
    }),
    prisma.examRoom.findUnique({ where: { studentId }, select: { roomNumber: true, seatNumber: true } }),
  ]);

  const uploadedTypes = documents.map((d) => d.type as string);

  return NextResponse.json({
    documentReview: docReview?.status || "PENDING",
    documentReviewRemark: docReview?.remark || null,
    revisionDocTypes: docReview?.revisionDocTypes || [],
    eligibility: eligibility?.status || "PENDING",
    eligibilityRemark: eligibility?.remark || null,
    examResult: examResult?.result || "PENDING",
    examResultRemark: examResult?.remark || null,
    uploadedDocuments: uploadedTypes,
    intent: effectiveIntent(student?.intentStatus, uploadedTypes),
    feeOption: effectiveFeeOption(student?.feeOption, uploadedTypes),
    confirmationStatus: enrollment?.confirmationStatus || null,
    enrollmentDocReviewStatus: enrollment?.documentReviewStatus || null,
    enrollmentDocCount: enrollDocs,
    // Only once the student may sit the exam: a room left over from before is not shown
    examRoom: eligibility?.status === "ELIGIBLE" && examRoom?.roomNumber && examRoom.seatNumber ? examRoom : null,
  });
}
