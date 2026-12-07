"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const LEAVE_MS = 220;
const DISMISS_PX = 90;

/**
 * A dialog that is a bottom sheet on phones (slides up, slides back down, can be swiped down by
 * its handle) and a centred card from `sm` up (pops in and out). Rendered into <body> so no
 * sticky or transformed ancestor can trap it under other content.
 *
 * Mount it to open it; it plays its exit and then calls `onClosed`, where the parent unmounts it.
 * `children` receives `close` for its own buttons.
 */
export function Sheet({
  labelledBy, onClosed, className, children,
}: {
  labelledBy: string;
  onClosed: () => void;
  className?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [leaving, setLeaving] = useState(false);
  const [drag, setDrag] = useState<number | null>(null); // px pulled down while swiping
  const start = useRef(0);

  const close = () => {
    if (leaving) return;
    setLeaving(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(onClosed, reduced ? 0 : LEAVE_MS);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    // Keep the page behind still while the sheet is up
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  });

  // While swiping the sheet follows the finger; once let go past the line it slides on from there
  const offset = drag ?? 0;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby={labelledBy} className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center print:hidden">
      <button
        type="button"
        aria-label="ปิด"
        tabIndex={-1}
        onClick={close}
        className={cn(
          "absolute inset-0 cursor-default bg-stone-900/60",
          leaving ? "motion-safe:animate-[fade-out_220ms_ease-in_forwards]" : "motion-safe:animate-[fade-in_200ms_ease-out]",
        )}
      />
      <div
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        className={cn(
          "relative flex max-h-full w-full max-w-sm flex-col rounded-[1.75rem] bg-white p-4 pt-7 shadow-2xl sm:pt-4",
          drag === null && "transition-transform duration-200",
          leaving
            ? "motion-safe:animate-[sheet-down_220ms_cubic-bezier(0.4,0,1,1)_forwards] sm:motion-safe:animate-[pop-out_160ms_ease-in_forwards]"
            : "motion-safe:animate-[sheet-up_320ms_cubic-bezier(0.2,0.9,0.2,1)] sm:motion-safe:animate-[menu-in_200ms_ease-out]",
          className,
        )}
      >
        {/* Handle: swipe down to dismiss (phones) */}
        <div
          aria-hidden
          className="absolute left-1/2 top-0 z-10 flex h-7 w-28 -translate-x-1/2 touch-none items-center justify-center sm:hidden"
          onPointerDown={(e) => {
            start.current = e.clientY;
            setDrag(0);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag !== null && !leaving) setDrag(Math.max(0, e.clientY - start.current));
          }}
          onPointerUp={() => {
            if ((drag ?? 0) > DISMISS_PX) close();
            else setDrag(null);
          }}
          onPointerCancel={() => !leaving && setDrag(null)}
        >
          <span className="h-1.5 w-10 rounded-full bg-stone-300" />
        </div>
        {children(close)}
      </div>
    </div>,
    document.body,
  );
}
