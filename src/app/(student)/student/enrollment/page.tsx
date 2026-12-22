"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import Link from "next/link";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { AlertTriangle, Ban, CalendarClock, CheckCircle2, CircleSlash, Clock, PenLine, Trophy } from "lucide-react";
import { Banner, Chip, FileSlot, LoadError, PageHeading, dangerButton, panel, primaryButton, quietButton, type Tone } from "@/components/student/ui";
import { cn } from "@/lib/utils";
import { ENROLLMENT_DOC_LABELS, ENROLLMENT_DOC_TYPES, IN_PERSON_ENROLLMENT_FORMS } from "@/lib/enrollment-docs";

type EnrollmentData = {
  allowed: boolean;
  result: string;
  rank: number | null;
  confirmationStatus: string;
  documentReviewStatus: string;
  documentRemark: string | null;
  revisionDocTypes: string[];
  documents: { type: string; fileUrl: string }[];
  periodStatus: "not_set" | "before" | "open" | "closed";
  enrollmentStart: string | null;
  enrollmentPrimaryEnd: string | null;
  enrollmentReserveEnd: string | null;
  canConfirmReserve: boolean;
  reserveRound: {
    roundNo: number;
    rankFrom: number;
    rankTo: number;
    deadline: string;
  } | null;
  reserveQueueMessage: string | null;
};

// The same one letter whether the student confirms or gives up the place
const ENROLL_DOCS = ENROLLMENT_DOC_TYPES.map((type) => ({
  type,
  label: ENROLLMENT_DOC_LABELS[type],
  hint: "ถ่ายรูปหรือสแกนให้เห็นครบทุกหน้า",
}));

const CONFIRMATION: Record<string, { tone: Tone; text: string }> = {
  PENDING: { tone: "warning", text: "ยังไม่ได้ยืนยันสิทธิ์" },
  CONFIRMED: { tone: "success", text: "ยืนยันสิทธิ์แล้ว" },
  WAIVED: { tone: "danger", text: "สละสิทธิ์แล้ว" },
};
const REVIEW: Record<string, { tone: Tone; text: string }> = {
  PENDING: { tone: "warning", text: "รอเจ้าหน้าที่ตรวจ" },
  APPROVED: { tone: "success", text: "เอกสารผ่านแล้ว" },
  REVISION: { tone: "danger", text: "ต้องแก้ไข" },
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function StudentEnrollmentPage() {
  const [data, setData] = useState<EnrollmentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const fetchData = () =>
    fetch(withBasePath("/api/student/enrollment"))
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: EnrollmentData) => {
        setData(d);
        setFailed(false);
        return d;
      })
      .catch(() => {
        setFailed(true);
        return null;
      });

  useEffect(() => {
    fetchData();
  }, []);

  const handleConfirm = async (action: "CONFIRMED" | "WAIVED") => {
    const label = action === "CONFIRMED" ? "ยืนยันสิทธิ์" : "สละสิทธิ์";
    const result = await Swal.fire({
      title: `${label}?`,
      text: action === "WAIVED" ? "เมื่อสละสิทธิ์แล้วจะไม่สามารถเปลี่ยนแปลงได้" : "ยืนยันการรับสิทธิ์เข้าเป็นนักเรียน",
      icon: action === "WAIVED" ? "warning" : "question",
      showCancelButton: true,
      reverseButtons: action === "WAIVED",
      confirmButtonColor: action === "CONFIRMED" ? "#017a38" : "#d8441a",
      cancelButtonText: "ยกเลิก",
      confirmButtonText: label,
    });
    if (!result.isConfirmed) return;
    setBusy(true);
    const res = await fetch(withBasePath("/api/student/enrollment"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmationStatus: action }),
    });
    setBusy(false);
    if (res.ok) {
      toast.success(`${label}แล้ว`);
      fetchData();
    } else {
      const err = await res.json().catch(() => null);
      toast.error(err?.error || "ดำเนินการไม่สำเร็จ");
    }
  };

  // When staff asked for changes and every file they named is back, send it for review again
  const afterChange = async (what: "upload" | "delete") => {
    const fresh = await fetchData();
    if (what !== "upload" || fresh?.documentReviewStatus !== "REVISION" || !fresh.revisionDocTypes.length) return;
    const have = fresh.documents.map((d) => d.type);
    if (!fresh.revisionDocTypes.every((t) => have.includes(t))) return;
    const res = await fetch(withBasePath("/api/student/enrollment/revision-check"), { method: "POST" });
    if (res.ok) {
      toast.success("ส่งเอกสารแก้ไขครบแล้ว รอเจ้าหน้าที่ตรวจสอบอีกครั้ง");
      fetchData();
    }
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeading title="รายงานตัวและมอบตัว" />
        {failed ? (
          <LoadError what="ข้อมูลการรายงานตัว" onRetry={fetchData} />
        ) : (
          <div aria-busy="true" aria-label="กำลังโหลด" className="space-y-6">
            <div className="h-32 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
            <div className="h-72 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
          </div>
        )}
      </div>
    );
  }

  if (!data.allowed) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeading title="รายงานตัวและมอบตัว" />
        <div className={cn(panel, "flex flex-col items-center gap-3 px-6 py-16 text-center")}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-stone-400">
            <Trophy className="h-7 w-7" />
          </span>
          <p className="font-bold text-stone-900">หน้านี้เปิดเฉพาะผู้ผ่านการคัดเลือก</p>
          <p className="text-stone-500">เมื่อประกาศผลสอบแล้ว ดูผลของคุณได้ที่หน้าติดตามสถานะ</p>
          <Link href="/student/status" className={cn(quietButton, "mt-2")}>
            ไปหน้าติดตามสถานะ
          </Link>
        </div>
      </div>
    );
  }

  const docs = ENROLL_DOCS;
  const uploaded = data.documents.filter((d) => docs.some((x) => x.type === d.type)).length;
  const canConfirm = data.periodStatus === "open" && data.confirmationStatus === "PENDING" && data.canConfirmReserve;
  const revision = data.documentReviewStatus === "REVISION" ? data.revisionDocTypes : [];
  const confirmation = CONFIRMATION[data.confirmationStatus] ?? CONFIRMATION.PENDING;
  const review = uploaded < docs.length
    ? { tone: "neutral" as Tone, text: `ส่งแล้ว ${uploaded} จาก ${docs.length}` }
    : REVIEW[data.documentReviewStatus] ?? REVIEW.PENDING;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeading title="รายงานตัวและมอบตัว">ยืนยันสิทธิ์เข้าเป็นนักเรียน แล้วส่งเอกสารมอบตัวให้ครบ</PageHeading>

      {/* When confirming is possible */}
      {data.periodStatus === "not_set" && (
        <Banner tone="warning" icon={<AlertTriangle className="h-5 w-5" />} title="ยังไม่ได้กำหนดช่วงเวลายืนยันสิทธิ์">
          รอประกาศจากโครงการ
        </Banner>
      )}
      {data.periodStatus === "before" && (
        <Banner tone="info" icon={<CalendarClock className="h-5 w-5" />} title="ยังไม่ถึงช่วงเวลายืนยันสิทธิ์">
          {data.result === "PASSED_PRIMARY" && data.enrollmentStart
            ? `เปิดให้ยืนยันสิทธิ์ตั้งแต่ ${formatDate(data.enrollmentStart)}`
            : data.reserveQueueMessage || "รอประกาศจากโครงการ"}
        </Banner>
      )}
      {data.periodStatus === "open" && (
        <Banner tone="success" icon={<Clock className="h-5 w-5" />} title="อยู่ในช่วงเวลายืนยันสิทธิ์">
          {data.result === "PASSED_PRIMARY"
            ? `สิ้นสุด ${formatDate(data.enrollmentPrimaryEnd!)}`
            : data.reserveRound
              ? `รอบเรียกที่ ${data.reserveRound.roundNo} (ลำดับ ${data.reserveRound.rankFrom}–${data.reserveRound.rankTo}) ยืนยันภายใน ${formatDate(data.reserveRound.deadline)}`
              : data.reserveQueueMessage || "เปิดให้ยืนยันสิทธิ์แล้ว"}
        </Banner>
      )}
      {data.periodStatus === "closed" && data.confirmationStatus === "PENDING" && (
        <Banner tone="danger" icon={<Ban className="h-5 w-5" />} title="หมดเวลายืนยันสิทธิ์แล้ว">
          ไม่ได้ยืนยันสิทธิ์ภายในเวลาที่กำหนด จึงถือว่าสละสิทธิ์
        </Banner>
      )}

      {/* Result and decision */}
      <section aria-labelledby="result-title" className={cn(panel, "p-5 sm:p-6")}>
        <h2 id="result-title" className="sr-only">ผลการคัดเลือก</h2>
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-stone-500">ผลการสอบคัดเลือก</dt>
            <dd className="mt-1 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-stone-900">{data.result === "PASSED_PRIMARY" ? "ตัวจริง" : "ตัวสำรอง"}</span>
              {data.rank && <span className="text-stone-500 tabular-nums">ลำดับที่ {data.rank}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-500">การยืนยันสิทธิ์</dt>
            <dd className="mt-2">
              <Chip tone={confirmation.tone}>{confirmation.text}</Chip>
            </dd>
          </div>
        </dl>

        {canConfirm && (
          <div className="mt-6 border-t border-stone-200 pt-6">
            <p className="font-bold text-stone-900">ต้องการเข้าเป็นนักเรียนโครงการ วมว. - ม.ทักษิณ หรือไม่</p>
            <p className="mt-1 text-sm text-stone-500">ยืนยันหรือสละสิทธิ์แล้ว แนบหนังสือยืนยันสิทธิ์ด้านล่างได้ทันที</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={busy} onClick={() => handleConfirm("CONFIRMED")} className={primaryButton}>
                <CheckCircle2 aria-hidden className="h-5 w-5" />
                ยืนยันสิทธิ์
              </button>
              <button type="button" disabled={busy} onClick={() => handleConfirm("WAIVED")} className={cn(dangerButton, "bg-ci-orange-50 text-ci-orange-700 hover:bg-ci-orange-100")}>
                <CircleSlash aria-hidden className="h-5 w-5" />
                สละสิทธิ์
              </button>
            </div>
          </div>
        )}
        {data.confirmationStatus === "PENDING" && data.periodStatus === "before" && data.canConfirmReserve && (
          <p className="mt-6 border-t border-stone-200 pt-6 text-stone-500">ปุ่มยืนยันสิทธิ์จะเปิดเมื่อถึงช่วงเวลาที่กำหนด</p>
        )}
      </section>

      {/* Documents */}
      {data.confirmationStatus !== "PENDING" && (
        <section aria-labelledby="docs-title" className={cn(panel, "p-5 sm:p-6")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="docs-title" className="text-xl font-bold text-stone-900">{data.confirmationStatus === "WAIVED" ? "เอกสารสละสิทธิ์" : "เอกสารมอบตัว"}</h2>
            <Chip tone={review.tone}>{review.text}</Chip>
          </div>

          {revision.length > 0 && (
            <Banner className="mt-5" tone="warning" icon={<AlertTriangle className="h-5 w-5" />} title="มีเอกสารต้องส่งใหม่">
              อัปโหลดไฟล์ที่มีป้าย &quot;ต้องแก้ไข&quot; อีกครั้ง
              {data.documentRemark && <span className="mt-2 block whitespace-pre-line">หมายเหตุจากเจ้าหน้าที่: {data.documentRemark}</span>}
            </Banner>
          )}

          <div className="mt-5 space-y-4">
            {docs.map((d) => (
              <FileSlot
                key={d.type}
                type={d.type}
                label={d.label}
                hint={d.hint}
                doc={data.documents.find((x) => x.type === d.type)}
                needsRevision={revision.includes(d.type)}
                locked={data.documentReviewStatus === "APPROVED"}
                onChanged={afterChange}
              />
            ))}
          </div>

          {data.confirmationStatus === "CONFIRMED" && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-stone-50 p-4">
              <PenLine aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-stone-500" />
              <div className="text-sm text-stone-600">
                <p className="font-bold text-stone-900">ไม่ต้องแนบเอกสารอื่น</p>
                <p className="mt-1">{IN_PERSON_ENROLLMENT_FORMS.join(" และ ")} กรอกที่โรงเรียนในวันมอบตัว</p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
