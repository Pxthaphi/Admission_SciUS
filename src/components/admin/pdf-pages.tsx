"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

/** pdf.js is loaded only when a PDF is first opened. */
let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;
function loadPdfjs() {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return pdfjs;
  });
  return pdfjsPromise;
}

/**
 * Renders every page of a PDF onto canvases, fitted to the container width, so the file
 * shows in our own viewer instead of the browser's PDF plug-in (which has its own toolbar
 * and sidebar, and does not show inside a frame on most phones).
 */
export function PdfPages({
  url, zoom, rotate, label, onPages, onError,
}: {
  url: string;
  zoom: number;
  rotate: number;
  label: string;
  onPages?: (count: number) => void;
  onError?: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [firstRatio, setFirstRatio] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    let task: PDFDocumentLoadingTask | null = null;
    loadPdfjs()
      .then((pdfjs) => {
        if (!live) return null;
        task = pdfjs.getDocument({ url });
        return task.promise;
      })
      .then((d) => {
        if (!live || !d) return;
        setDoc(d);
        onPages?.(d.numPages);
        return d.getPage(1).then((page) => {
          const v = page.getViewport({ scale: 1 });
          if (live) setFirstRatio(v.height / v.width);
        });
      })
      .catch(() => live && onError?.());
    return () => {
      live = false;
      task?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callbacks are notifications only
  }, [url]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  // 100% = the whole first page fits the box (like the image view); zoom scales from there.
  // 12px is kept for the scrollbars so a zoomed page never depends on whether they show.
  const sideways = rotate % 180 !== 0;
  const ratio = firstRatio ? (sideways ? 1 / firstRatio : firstRatio) : null;
  const fit = ratio ? Math.floor(Math.min(box.width - 48 - 12, (box.height - 48 - 12) / ratio)) : 0;
  const pageWidth = Math.max(0, fit) * zoom;

  // The size is measured on the outer box, which has no scrollbars. Measuring the scroller
  // itself would loop: a scrollbar appears → less room → smaller page → scrollbar goes → …
  return (
    <div ref={boxRef} className="absolute inset-0">
      <div className="h-full overflow-auto">
        {!doc || !pageWidth ? null : (
          <div className="flex min-w-fit flex-col items-center gap-4 p-6">
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage key={i} doc={doc} number={i + 1} width={pageWidth} rotate={rotate} label={`${label} หน้า ${i + 1}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const MAX_CANVAS_PX = 4096;

function PdfPage({ doc, number, width, rotate, label }: { doc: PDFDocumentProxy; number: number; width: number; rotate: number; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    let live = true;
    let task: RenderTask | null = null;
    doc.getPage(number).then((page) => {
      if (!live) return;
      const base = page.getViewport({ scale: 1, rotation: rotate });
      setRatio(base.height / base.width);
      // Sharp on high-DPI screens, but capped so a big zoom doesn't make a huge canvas.
      const dpr = window.devicePixelRatio || 1;
      const scale = Math.min((width / base.width) * dpr, MAX_CANVAS_PX / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale, rotation: rotate });
      // Draw off-screen, then swap in, so the page never flashes blank while re-rendering.
      const off = document.createElement("canvas");
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      task = page.render({ canvas: off, viewport });
      task.promise
        .then(() => {
          const canvas = canvasRef.current;
          if (!live || !canvas) return;
          canvas.width = off.width;
          canvas.height = off.height;
          canvas.getContext("2d")?.drawImage(off, 0, 0);
        })
        .catch(() => {});
    });
    return () => {
      live = false;
      task?.cancel();
    };
  }, [doc, number, width, rotate]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      style={{ width, height: width * ratio }}
      className="shrink-0 rounded-lg bg-white shadow-2xl"
    />
  );
}
