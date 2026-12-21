import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  PAYMENT_SETTING_KEYS, effectiveFeeOption, effectiveIntent, paymentMethod, readPaymentSettings,
} from "@/lib/round2";

async function load(studentId: number) {
  const [student, settings] = await Promise.all([
    prisma.student.findUnique({
      where: { id: studentId },
      select: {
        intentStatus: true,
        intentAt: true,
        feeOption: true,
        documents: { select: { type: true, fileUrl: true, uploadedAt: true } },
        documentReview: { select: { status: true, remark: true, revisionDocTypes: true } },
      },
    }),
    prisma.systemSetting.findMany({ where: { key: { in: [...PAYMENT_SETTING_KEYS] } } }),
  ]);
  if (!student) return null;
  const uploaded = student.documents.map((d) => d.type as string);
  const payment = readPaymentSettings(Object.fromEntries(settings.map((s) => [s.key, s.value])));
  const method = paymentMethod(payment);
  return {
    intent: effectiveIntent(student.intentStatus, uploaded),
    intentAt: student.intentAt,
    feeOption: effectiveFeeOption(student.feeOption, uploaded),
    documents: student.documents,
    review: {
      status: student.documentReview?.status ?? "PENDING",
      remark: student.documentReview?.remark ?? null,
      revisionDocTypes: student.documentReview?.revisionDocTypes ?? [],
    },
    payment: {
      ready: method !== null,
      method,
      // Only sent when students are to transfer to it
      transfer:
        method === "transfer"
          ? {
              bank: payment.transferBank,
              branch: payment.transferBranch,
              accountNo: payment.transferAccountNo,
              accountName: payment.transferAccountName,
            }
          : null,
      amount: payment.amount,
      start: payment.start,
      end: payment.end,
    },
  };
}

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const data = await load(parseInt(session.user.id));
  if (!data) return NextResponse.json({ error: "Student not found" }, { status: 404 });
  return NextResponse.json(data);
}

/**
 * Body: { intent?: "CONFIRMED" | "WAIVED", feeOption?: "PAY" | "EXEMPT" }
 * Choices can change until staff approve the documents.
 */
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const studentId = parseInt(session.user.id);
  const current = await load(studentId);
  if (!current) return NextResponse.json({ error: "Student not found" }, { status: 404 });
  if (current.review.status === "APPROVED") {
    return NextResponse.json({ error: "เอกสารผ่านการตรวจสอบแล้ว เปลี่ยนแปลงไม่ได้" }, { status: 409 });
  }

  const body = (await req.json()) as { intent?: string; feeOption?: string };
  const data: { intentStatus?: "CONFIRMED" | "WAIVED"; intentAt?: Date; feeOption?: "PAY" | "EXEMPT" } = {};

  if (body.intent !== undefined) {
    if (body.intent !== "CONFIRMED" && body.intent !== "WAIVED") {
      return NextResponse.json({ error: "ตัวเลือกไม่ถูกต้อง" }, { status: 400 });
    }
    if (body.intent === "WAIVED" && !current.documents.some((d) => d.type === "INTENT_WAIVE")) {
      return NextResponse.json({ error: "กรุณาแนบหนังสือสละสิทธิ์ก่อน" }, { status: 400 });
    }
    data.intentStatus = body.intent;
    data.intentAt = new Date();
  }

  if (body.feeOption !== undefined) {
    if (body.feeOption !== "PAY" && body.feeOption !== "EXEMPT") {
      return NextResponse.json({ error: "ตัวเลือกไม่ถูกต้อง" }, { status: 400 });
    }
    if ((data.intentStatus ?? current.intent) !== "CONFIRMED") {
      return NextResponse.json({ error: "กรุณายืนยันสิทธิ์ก่อน" }, { status: 400 });
    }
    data.feeOption = body.feeOption;
  }

  await prisma.student.update({ where: { id: studentId }, data });

  await writeAuditLog({
    userId: studentId,
    userRole: "student",
    action: "UPDATE_ROUND2_CHOICE",
    targetTable: "Document",
    targetId: studentId,
    oldValue: {
      ...(data.intentStatus ? { intentStatus: current.intent } : {}),
      ...(data.feeOption ? { feeOption: current.feeOption } : {}),
    },
    newValue: {
      ...(data.intentStatus ? { intentStatus: data.intentStatus } : {}),
      ...(data.feeOption ? { feeOption: data.feeOption } : {}),
    },
  });

  // A changed choice is a new submission: make sure staff see it (again) in the review queue
  await prisma.documentReview.upsert({
    where: { studentId },
    create: { studentId },
    update: current.review.status === "REVISION" ? {} : { status: "PENDING" },
  });

  return NextResponse.json(await load(studentId));
}
