"use client";

import { withBasePath } from "@/lib/base-path";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { AlertCircle, ArrowRight, Bell, CheckCircle2, Clock, DoorOpen, FileSearch, Lock, PartyPopper } from "lucide-react";
import { round2Complete } from "@/lib/round2";
import { getLatestUpdate, isWaived, resolveSteps, stepsConfig, type ResolvedStep, type StatusData } from "@/lib/student-steps";
import { StepMeter, stepTone } from "@/components/student/step-progress";
import { Banner, Chip, LoadError, PageHeading, panel, primaryButton } from "@/components/student/ui";
import { Sheet } from "@/components/student/sheet";
import { cn } from "@/lib/utils";

const CI_CONFETTI = ["#019444", "#f4bd25", "#ef5422", "#5563b5"];

const toneOnDark: Record<ReturnType<typeof stepTone>, string> = {
  success: "bg-ci-green-500/20 text-ci-green-200",
  warning: "bg-ci-yellow-400/20 text-ci-yellow-200",
  danger: "bg-ci-orange-500/25 text-ci-orange-200",
  info: "bg-ci-blue-400/25 text-ci-blue-100",
  neutral: "bg-white/10 text-white/70",
};

export default function StatusPage() {
  const [data, setData] = useState<StatusData | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<ReturnType<typeof getLatestUpdate>>(null);

  const celebrate = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = Date.now() + 2500;
    const frame = () => {
      confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors: CI_CONFETTI });
      confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors: CI_CONFETTI });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
    setTimeout(() => confetti({ particleCount: 100, spread: 100, origin: { x: 0.5, y: 0.5 }, colors: CI_CONFETTI }), 300);
  }, []);

  const load = useCallback(() => {
    fetch(withBasePath("/api/student/status"))
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: StatusData) => {
        setData(d);
        setFailed(false);
        // Announce the latest result once per session
        const update = getLatestUpdate(d);
        if (!update) return;
        const seenKey = `status_seen_${update.title}`;
        if (sessionStorage.getItem(seenKey)) return;
        sessionStorage.setItem(seenKey, "1");
        setNotice(update);
        if (d.examResult === "PASSED_PRIMARY" || d.examResult === "PASSED_RESERVE") setTimeout(celebrate, 400);
      })
      .catch(() => setFailed(true));
  }, [celebrate]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeading title="ติดตามสถานะ" />
        {failed ? (
          <LoadError what="สถานะ" onRetry={load} />
        ) : (
          <div aria-busy="true" aria-label="กำลังโหลด" className="space-y-6">
            <div className="h-56 animate-pulse rounded-[1.75rem] bg-ci-blue-900/15" />
            <div className="h-80 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
          </div>
        )}
      </div>
    );
  }

  const steps = resolveSteps(data);
  const waived = isWaived(data);
  const total = waived ? 2 : 5;
  const current = steps[steps.length - 1];
  const done = steps.filter((s) => s.state === "complete").length;
  const passed = data.examResult === "PASSED_PRIMARY" || data.examResult === "PASSED_RESERVE";
  const waitingReview = round2Complete(data.intent, data.feeOption, data.uploadedDocuments) && data.documentReview === "PENDING";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeading title="ติดตามสถานะ">ผลการตรวจเอกสารและประกาศต่าง ๆ จะแสดงที่นี่</PageHeading>

      {/* Where things stand now */}
      <section aria-labelledby="now" className="rounded-[1.75rem] bg-ci-blue-900 p-6 text-white sm:p-7">
        <p className="text-sm text-white/60">{done === total ? `ครบทั้ง ${total} ขั้นแล้ว` : `ขั้นที่ ${steps.length} จาก ${total}`}</p>
        <h2 id="now" className="mt-1 text-xl font-bold sm:text-2xl">{current.label}</h2>
        <p className={cn("mt-3 inline-flex rounded-full px-3 py-1 text-sm font-bold", toneOnDark[stepTone(current.variant)])}>{current.statusLabel}</p>
        {current.remark && <p className="mt-4 whitespace-pre-line rounded-2xl bg-white/10 px-4 py-3 text-sm text-white/85">{current.remark}</p>}
        <div className="mt-6">
          <StepMeter done={done} current={current.state !== "complete"} total={total} tone={stepTone(current.variant)} dark />
        </div>
        {current.action && (
          <Link
            href={current.action.href}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 font-bold text-ci-blue-900 transition-colors hover:bg-ci-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
          >
            {current.action.label}
            <ArrowRight aria-hidden className="h-5 w-5" />
          </Link>
        )}
      </section>

      {/* Eligible and the exam is still ahead: where to sit */}
      {data.eligibility === "ELIGIBLE" && data.examResult === "PENDING" && (
        <section aria-labelledby="exam-room" className={cn(panel, "mt-6 p-5 sm:p-6")}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ci-blue-50 text-ci-blue-700">
              <DoorOpen aria-hidden className="h-5 w-5" />
            </span>
            <h2 id="exam-room" className="text-lg font-bold text-stone-900">ห้องสอบของคุณ</h2>
          </div>
          {data.examRoom ? (
            <dl className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-stone-50 px-4 py-3">
                <dt className="text-sm text-stone-500">ห้องสอบ</dt>
                <dd className="text-3xl font-bold tabular-nums text-stone-900">{data.examRoom.roomNumber}</dd>
              </div>
              <div className="rounded-2xl bg-stone-50 px-4 py-3">
                <dt className="text-sm text-stone-500">เลขที่นั่งสอบ</dt>
                <dd className="text-3xl font-bold tabular-nums text-stone-900">{data.examRoom.seatNumber}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-stone-500">ยังไม่ได้ประกาศห้องสอบ เมื่อประกาศแล้วจะแสดงที่นี่และในหน้าหลัก</p>
          )}
        </section>
      )}

      {waitingReview && (
        <Banner className="mt-6" tone="info" icon={<FileSearch className="h-5 w-5" />} title="ส่งข้อมูลครบแล้ว">
          รอเจ้าหน้าที่ตรวจสอบเอกสาร ผลจะแสดงที่หน้านี้
        </Banner>
      )}

      {/* Every step */}
      <section aria-labelledby="all-steps" className={cn(panel, "mt-6 p-5 sm:p-6")}>
        <h2 id="all-steps" className="text-lg font-bold text-stone-900">ทุกขั้นตอน</h2>
        <ol className="mt-5">
          {steps.map((s, i) => (
            <TimelineRow key={s.key} step={s} last={i === total - 1 || (waived && i === steps.length - 1)} />
          ))}
          {!waived &&
            stepsConfig.slice(steps.length).map((s, i) => (
              <li key={s.key} className="flex gap-4">
                <Rail icon={<Lock className="h-4 w-4" />} className="bg-stone-100 text-stone-400" last={steps.length + i === total - 1} />
                <div className="pb-7 pt-1.5">
                  <p className="font-bold text-stone-400">{s.label}</p>
                  <p className="mt-0.5 text-sm text-stone-400">ยังไม่ถึงขั้นนี้</p>
                </div>
              </li>
            ))}
        </ol>
      </section>

      {/* Latest result, once per session */}
      {notice && (
        <Sheet labelledBy="notice-title" onClosed={() => setNotice(null)} className="overflow-hidden p-0 sm:p-0">
          {(close) => (
            <>
              <div className={cn("px-6 pb-6 pt-9 text-center", notice.variant === "danger" ? "bg-ci-orange-50" : notice.variant === "info" ? "bg-ci-blue-50" : "bg-ci-green-50")}>
                <span
                  className={cn(
                    "mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white",
                    notice.variant === "danger" ? "bg-ci-orange-600" : notice.variant === "info" ? "bg-ci-blue-600" : "bg-ci-green-700",
                  )}
                >
                  {passed ? <PartyPopper className="h-8 w-8" /> : <Bell className="h-7 w-7" />}
                </span>
                {passed && <p className="mt-4 font-bold text-ci-green-800">ยินดีด้วย</p>}
                <h3 id="notice-title" className={cn("text-xl font-bold text-stone-900", passed ? "mt-1" : "mt-4")}>{notice.title}</h3>
                <p className="mt-2 text-stone-600">{notice.message}</p>
              </div>
              <div className="p-4">
                <button type="button" autoFocus onClick={close} className={cn(primaryButton, "w-full")}>
                  รับทราบ
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}

function Rail({ icon, className, last }: { icon: React.ReactNode; className: string; last: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", className)}>{icon}</span>
      {!last && <span aria-hidden className="w-0.5 flex-1 bg-stone-200" />}
    </div>
  );
}

function TimelineRow({ step, last }: { step: ResolvedStep; last: boolean }) {
  const tone = stepTone(step.variant);
  const complete = step.state === "complete";
  const icon = complete ? <CheckCircle2 className="h-5 w-5" /> : tone === "danger" ? <AlertCircle className="h-5 w-5" /> : <Clock className="h-5 w-5" />;
  const circle = complete
    ? "bg-ci-green-700 text-white"
    : tone === "danger"
      ? "bg-ci-orange-100 text-ci-orange-700 ring-2 ring-ci-orange-500"
      : "bg-ci-yellow-100 text-ci-yellow-800 ring-2 ring-ci-yellow-400";
  return (
    <li className="flex gap-4" aria-current={complete ? undefined : "step"}>
      <Rail icon={icon} className={circle} last={last} />
      <div className="min-w-0 pb-7 pt-1.5">
        <p className="font-bold text-stone-900">{step.label}</p>
        <div className="mt-2">
          <Chip tone={tone}>{step.statusLabel}</Chip>
        </div>
      </div>
    </li>
  );
}
