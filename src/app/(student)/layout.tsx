import { StudentNav } from "@/components/shared/student-nav";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { profileGaps } from "@/lib/student-profile";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const id = Number(session?.user?.id);
  const [student, result] = Number.isFinite(id)
    ? await Promise.all([
        prisma.student.findUnique({ where: { id } }),
        prisma.examResult.findUnique({ where: { studentId: id }, select: { result: true } }),
      ])
    : [null, null];

  const name = student ? `${student.prefix ?? ""}${student.firstName} ${student.lastName}` : (session?.user?.name ?? "");
  const missing = student ? profileGaps(student as unknown as Record<string, unknown>).missing : 0;

  return (
    <div className="flex min-h-screen flex-col bg-stone-100 print:min-h-0 print:bg-white">
      <StudentNav
        name={name}
        firstName={student?.firstName ?? name}
        examId={student?.examId ?? null}
        showEnrollment={result?.result === "PASSED_PRIMARY" || result?.result === "PASSED_RESERVE"}
        profileMissing={missing}
      />
      {/* Bottom padding clears the floating tab bar on phones and tablets */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-6 sm:px-6 lg:pb-12 lg:pt-8 print:max-w-none print:p-0">{children}</main>
      <footer className="hidden border-t border-stone-200 lg:block print:hidden">
        <div className="mx-auto max-w-6xl px-6 py-6 text-center">
          <p className="text-sm leading-relaxed text-stone-500">ระบบสมัครสอบคัดเลือกนักเรียนเข้าเป็นนักเรียนชั้นมัธยมศึกษาปีที่ 4 โครงการ วมว. - ม.ทักษิณ คู่ศูนย์โรงเรียนป่าพะยอมพิทยาคม</p>
        </div>
      </footer>
    </div>
  );
}
