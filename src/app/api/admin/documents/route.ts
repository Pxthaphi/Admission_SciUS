import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { effectiveFeeOption, effectiveIntent, round2Complete, round2DocTypes } from "@/lib/round2";

export async function GET() {
  const session = await auth();
  if (!session || session.user.role === "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const reviews = await prisma.documentReview.findMany({
    include: {
      student: {
        include: { documents: { select: { type: true, fileUrl: true } } },
      },
    },
    orderBy: { student: { examId: "asc" } },
  });

  const data = reviews.map((r) => {
    const uploaded = r.student.documents.map((d) => d.type as string);
    const intent = effectiveIntent(r.student.intentStatus, uploaded);
    const feeOption = effectiveFeeOption(r.student.feeOption, uploaded);
    return {
    id: r.id,
    studentId: r.studentId,
    examId: r.student.examId || "-",
    firstName: r.student.firstName,
    lastName: r.student.lastName,
    school: r.student.school || "-",
    province: r.student.province || "-",
    status: r.status,
    remark: r.remark,
    revisionDocTypes: r.revisionDocTypes || [],
    documents: r.student.documents,
    intent,
    intentAt: r.student.intentAt,
    feeOption,
    // The files that matter for this student's choices
    docTypes: round2DocTypes(intent, feeOption, uploaded),
    // Choice made and its files uploaded: ready for staff
    complete: round2Complete(intent, feeOption, uploaded),
    };
  });

  return NextResponse.json(data);
}
