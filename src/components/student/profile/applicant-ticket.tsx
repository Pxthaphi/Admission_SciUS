import { withBasePath } from "@/lib/base-path";
import Image from "next/image";
import { formatNationalId } from "@/lib/utils";

/**
 * The applicant's card, drawn like an exam admission ticket: who they are and the number
 * they will be asked for, with a tear line and the four colours of the project's logo.
 */
export function ApplicantTicket({
  name, examId, nationalId, school, examRoom,
}: {
  name: string;
  examId: string | null;
  nationalId: string;
  school: string | null;
  /** Shown once the student is eligible and has been given a seat. */
  examRoom?: { roomNumber: string; seatNumber: string } | null;
}) {
  return (
    <section aria-label="บัตรผู้สมัคร" className="relative overflow-hidden rounded-[1.75rem] bg-ci-blue-900 text-white">
      <div className="px-6 pt-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white">
            <Image src={withBasePath("/SCiUS_Logo.webp")} alt="" width={36} height={36} className="h-8 w-8 object-contain" />
          </span>
          <p className="text-sm leading-tight text-white/70">
            <span className="block font-bold text-white">โครงการ วมว. - ม.ทักษิณ</span>
            คู่ศูนย์โรงเรียนป่าพะยอมพิทยาคม
          </p>
        </div>
        <h1 className="mt-6 text-2xl font-bold leading-snug">{name}</h1>
        <p className="mt-4 text-sm text-white/60">เลขประจำตัวสอบ</p>
        <p className="text-[2rem] font-bold leading-tight tabular-nums tracking-wide">
          {examId ?? <span className="text-xl font-medium text-white/70">ยังไม่มีเลขประจำตัวสอบ</span>}
        </p>
      </div>

      {/* Tear line: notches cut in the page colour, dashes between them */}
      <div aria-hidden className="relative my-5 h-6">
        <span className="absolute -left-3 top-0 h-6 w-6 rounded-full bg-stone-100" />
        <span className="absolute -right-3 top-0 h-6 w-6 rounded-full bg-stone-100" />
        <span className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-white/20" />
      </div>

      {examRoom && (
        <dl aria-label="ห้องสอบ" className="mx-6 mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15">
          <div className="bg-white/10 px-4 py-3">
            <dt className="text-sm text-white/60">ห้องสอบ</dt>
            <dd className="text-2xl font-bold tabular-nums">{examRoom.roomNumber}</dd>
          </div>
          <div className="bg-white/10 px-4 py-3">
            <dt className="text-sm text-white/60">เลขที่นั่งสอบ</dt>
            <dd className="text-2xl font-bold tabular-nums">{examRoom.seatNumber}</dd>
          </div>
        </dl>
      )}

      <dl className="grid gap-4 px-6 pb-6 min-[420px]:grid-cols-2 lg:grid-cols-1">
        <div>
          <dt className="text-sm text-white/60">เลขประจำตัวประชาชน</dt>
          <dd className="mt-1 tabular-nums">{formatNationalId(nationalId)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-white/60">โรงเรียน</dt>
          <dd className="mt-1">{school || "ยังไม่ได้กรอก"}</dd>
        </div>
      </dl>

      <div aria-hidden className="flex h-1.5">
        <span className="flex-1 bg-ci-green-500" />
        <span className="flex-1 bg-ci-yellow-400" />
        <span className="flex-1 bg-ci-orange-500" />
        <span className="flex-1 bg-ci-blue-400" />
      </div>
    </section>
  );
}
