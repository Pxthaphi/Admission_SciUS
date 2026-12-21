import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const student = await prisma.student.findFirst({
    where: { id: parseInt(session.user.id) },
    include: {
      documents: {
        select: { type: true, fileUrl: true, uploadedAt: true },
        orderBy: { uploadedAt: "desc" },
      },
    },
  });

  if (!student) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(student);
}

/* Fields a student may change. Name, national ID and application number are printed on the
   payment slip and come from the application, so only staff change those. */
const text = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null));
const phone = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v ? v.replace(/\D/g, "") : null))
  .refine((v) => v === null || /^0\d{8,9}$/.test(v), "เบอร์โทรต้องเป็นตัวเลข 9-10 หลัก ขึ้นต้นด้วย 0");
const email = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.email().safeParse(v).success, "รูปแบบอีเมลไม่ถูกต้อง");

const profileUpdate = z
  .object({
    dateOfBirth: z
      .string()
      .nullable()
      .optional()
      .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "วันเกิดไม่ถูกต้อง"),
    school: text(200),
    province: text(100),
    phone,
    email,
    homePhone: phone,
    addressNo: text(50),
    moo: text(20),
    road: text(100),
    soi: text(100),
    village: text(100),
    subDistrict: text(100),
    district: text(100),
    addressProvince: text(100),
    postalCode: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^\d{5}$/.test(v), "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก"),
    parentName: text(200),
    parentRelation: text(50),
    parentPhone: phone,
    parentEmail: email,
  })
  .partial();

export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = profileUpdate.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: issue?.message ?? "ข้อมูลไม่ถูกต้อง", field: issue?.path[0] }, { status: 400 });
  }

  // Only keys that were sent are changed. Zod 4 still runs each field's transform when its key
  // is absent, so the parsed object carries `null` for every field of the other sections;
  // writing those would wipe what the student saved there.
  const sent = Object.fromEntries(
    Object.entries(parsed.data).filter(([k]) => Object.prototype.hasOwnProperty.call(raw, k)),
  ) as typeof parsed.data;
  const { dateOfBirth, ...rest } = sent;
  const data = {
    ...rest,
    ...(dateOfBirth !== undefined ? { dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`) : null } : {}),
  };

  const studentId = parseInt(session.user.id);
  const keys = Object.keys(data) as (keyof typeof data)[];
  const before = await prisma.student.findUnique({
    where: { id: studentId },
    select: Object.fromEntries(keys.map((k) => [k, true])),
  });
  const student = await prisma.student.update({ where: { id: studentId }, data });

  await writeAuditLog({
    userId: studentId,
    userRole: "student",
    action: "UPDATE_PROFILE",
    targetTable: "Student",
    targetId: studentId,
    oldValue: before,
    newValue: data,
  });

  return NextResponse.json(student);
}
