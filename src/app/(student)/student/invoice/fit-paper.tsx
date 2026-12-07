"use client";

import { useEffect, useRef, useState } from "react";

/** A4 width in CSS px (595.28pt at 96 dpi). */
const PAPER_PX = (595.28 * 96) / 72;

/** Shrinks the A4 sheet to fit narrow screens; printing always uses the real size. */
export function FitPaper({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / PAPER_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full">
      <div className="paper-fit mx-auto w-fit" style={{ zoom }}>
        {children}
      </div>
    </div>
  );
}
