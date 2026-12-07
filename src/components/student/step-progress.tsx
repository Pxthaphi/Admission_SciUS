import Link from "next/link";
import { ArrowRight, ChevronRight, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Chip, type Tone } from "@/components/student/ui";
import { panel, primaryButton } from "@/components/student/styles";
import type { ResolvedStep } from "@/lib/student-steps";

export const stepTone = (v: ResolvedStep["variant"]): Tone =>
  v === "success" ? "success" : v === "pending" ? "warning" : v === "danger" ? "danger" : "info";

const meterFill: Record<Tone, string> = {
  success: "bg-ci-green-500",
  warning: "bg-ci-yellow-400",
  danger: "bg-ci-orange-500",
  info: "bg-ci-blue-400",
  neutral: "bg-stone-300",
};

/** One segment per step: done ones filled green, the current one in its tone, the rest empty. */
export function StepMeter({ done, current, total, tone, dark = false }: { done: number; current: boolean; total: number; tone: Tone; dark?: boolean }) {
  return (
    <div aria-hidden className="flex gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            i < done ? "bg-ci-green-500" : i === done && current ? meterFill[tone] : dark ? "bg-white/15" : "bg-stone-200",
          )}
        />
      ))}
    </div>
  );
}

/** Where the student is now, and the one thing to do next (if it is on another page). */
export function CurrentStepCard({ steps, total, hideActionOn }: { steps: ResolvedStep[]; total: number; hideActionOn?: string }) {
  const last = steps[steps.length - 1];
  const done = steps.filter((s) => s.state === "complete").length;
  const allDone = done === total;
  const action = last.action && !(hideActionOn && last.action.href.startsWith(hideActionOn)) ? last.action : null;

  return (
    <section aria-labelledby="now-title" className={cn(panel, "p-5 sm:p-6")}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-stone-500">{allDone ? `ครบทั้ง ${total} ขั้นแล้ว` : `ขั้นที่ ${steps.length} จาก ${total}`}</p>
        <Link href="/student/status" className="inline-flex items-center gap-1 rounded-full text-sm font-bold text-ci-blue-700 hover:underline">
          ดูทุกขั้น
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
      <h2 id="now-title" className="mt-1 text-lg font-bold text-stone-900">{last.label}</h2>
      <div className="mt-2">
        <Chip tone={stepTone(last.variant)}>{last.statusLabel}</Chip>
      </div>
      <div className="mt-4">
        <StepMeter done={done} current={last.state !== "complete"} total={total} tone={stepTone(last.variant)} />
      </div>
      {action && (
        <Link href={action.href} className={cn(primaryButton, "mt-5 w-full sm:w-auto")}>
          {action.label}
          <ArrowRight aria-hidden className="h-5 w-5" />
        </Link>
      )}
    </section>
  );
}

/** How much of the profile is filled in, and the way there. */
export function ProfileProgressLink({ filled, required, className }: { filled: number; required: number; className?: string }) {
  const missing = required - filled;
  return (
    <Link
      href="/student/profile"
      className={cn(panel, "flex items-center gap-4 p-5 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500", className)}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ci-blue-50 text-ci-blue-700">
        <UserRound aria-hidden className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-stone-900">ข้อมูลส่วนตัว</span>
        <span className={cn("block text-sm", missing > 0 ? "text-ci-yellow-800" : "text-stone-500")}>
          {missing > 0 ? `ยังไม่ได้กรอก ${missing} ช่อง` : "กรอกครบแล้ว"}
        </span>
        <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-stone-200">
          <span className={cn("block h-full rounded-full", missing > 0 ? "bg-ci-yellow-400" : "bg-ci-green-500")} style={{ width: `${(filled / required) * 100}%` }} />
        </span>
      </span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-stone-400" />
    </Link>
  );
}
