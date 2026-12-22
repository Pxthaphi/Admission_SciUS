"use client";

import { withBasePath } from "@/lib/base-path";
import { useState } from "react";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Eye, Loader2, RefreshCw, Trash2, Upload, XCircle } from "lucide-react";
import { getFileUrl } from "@/lib/utils";

/*
 * The student area's kit. Every page is built from these, so they read as one system:
 *   panel    white, 28px radius, hairline ring; dark blue only for what the student holds or
 *            acts on first (the applicant ticket, the current step, the payment card)
 *   actions  full pills: green for the main action, stone for the rest, orange for giving something up
 *   tones    green done · yellow waiting or to fix · orange given up or failed · blue information
 */

import { dangerButton, focusRing, panel, primaryButton, quietButton } from "@/components/student/styles";

export { dangerButton, focusRing, panel, primaryButton, quietButton };

export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

const toneText: Record<Tone, string> = {
  success: "bg-ci-green-50 text-ci-green-800",
  warning: "bg-ci-yellow-50 text-ci-yellow-900",
  danger: "bg-ci-orange-50 text-ci-orange-800",
  info: "bg-ci-blue-50 text-ci-blue-800",
  neutral: "bg-stone-100 text-stone-600",
};
const toneDot: Record<Tone, string> = {
  success: "bg-ci-green-600",
  warning: "bg-ci-yellow-500",
  danger: "bg-ci-orange-600",
  info: "bg-ci-blue-500",
  neutral: "bg-stone-400",
};

/** Page title with one line saying what the page is for. */
export function PageHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-stone-900 sm:text-[1.75rem]">{title}</h1>
      {children && <p className="mt-1 text-stone-500">{children}</p>}
    </div>
  );
}

/** A status in a few words. The dot carries the tone; the words carry the meaning. */
export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex min-h-7 items-center gap-2 rounded-full px-3 py-0.5 text-sm font-bold ${toneText[tone]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${toneDot[tone]}`} />
      {children}
    </span>
  );
}

export function Banner({
  tone, icon, title, children, className = "",
}: {
  tone: Tone;
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" className={`flex items-start gap-3 rounded-2xl px-4 py-3 ${toneText[tone]} ${className}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="font-bold">{title}</p>
        {children && <div className="mt-1 text-sm">{children}</div>}
      </div>
    </div>
  );
}

export const thDateTime = (d: string) =>
  new Date(d).toLocaleString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export type SlotDoc = { type: string; fileUrl: string; uploadedAt?: string };

/**
 * One document to send: a large drop target until a file is attached, then view / replace /
 * delete. On phones the picker also offers the camera, since most letters are photographed.
 */
export function FileSlot({
  type, label, hint, doc, needsRevision, locked, onChanged,
}: {
  type: string;
  label: string;
  hint: string;
  doc: SlotDoc | undefined;
  needsRevision: boolean;
  locked: boolean;
  /** After a file was sent or removed. */
  onChanged: (what: "upload" | "delete") => void;
}) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", type);
      const res = await fetch(withBasePath("/api/student/documents/upload"), { method: "POST", body: form });
      if (!res.ok) toast.error((await res.json()).error || "อัปโหลดไม่สำเร็จ");
      else {
        toast.success("อัปโหลดแล้ว");
        onChanged("upload");
      }
    } catch {
      toast.error("อัปโหลดไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง");
    }
    setUploading(false);
  };

  const remove = async () => {
    const r = await Swal.fire({ icon: "warning", title: "ลบไฟล์นี้?", showCancelButton: true, confirmButtonText: "ลบไฟล์", cancelButtonText: "ยกเลิก", reverseButtons: true, confirmButtonColor: "#d8441a" });
    if (!r.isConfirmed) return;
    const res = await fetch(withBasePath("/api/student/documents/delete"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    if (res.ok) {
      toast.success("ลบไฟล์แล้ว");
      onChanged("delete");
    } else toast.error("ลบไม่สำเร็จ");
  };

  const picker = (
    <input
      type="file"
      accept=".pdf,.jpg,.jpeg,.png,.webp,image/*,application/pdf"
      className="sr-only"
      disabled={uploading || locked}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) upload(f);
        e.target.value = "";
      }}
    />
  );
  const pill =
    "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-stone-100 px-4 text-sm font-bold text-stone-700 transition-colors hover:bg-stone-200 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ci-blue-500";

  return (
    <div className={`rounded-2xl border p-4 ${needsRevision ? "border-ci-yellow-400 bg-ci-yellow-50/60" : "border-stone-200"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-bold text-stone-900">{label}</p>
        {needsRevision && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full bg-ci-yellow-100 px-2 text-xs font-bold text-ci-yellow-900">
            <AlertTriangle className="h-3 w-3" />
            ต้องแก้ไข
          </span>
        )}
      </div>

      {doc && !needsRevision ? (
        <div className="mt-3 flex flex-col gap-3">
          <span className="inline-flex items-center gap-2 text-sm text-ci-green-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {doc.uploadedAt ? `แนบแล้ว เมื่อ ${thDateTime(doc.uploadedAt)}` : "แนบแล้ว"}
          </span>
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2 min-[480px]:flex">
            <a href={getFileUrl(doc.fileUrl)} target="_blank" rel="noopener noreferrer" className={pill}>
              <Eye className="h-4 w-4" />
              ดูไฟล์
            </a>
            {!locked && (
              <>
                <label className={`${pill} cursor-pointer`}>
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  เปลี่ยนไฟล์
                  {picker}
                </label>
                <button
                  type="button"
                  onClick={remove}
                  aria-label={`ลบ${label}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-ci-orange-50 text-ci-orange-700 transition-colors hover:bg-ci-orange-100 ${focusRing}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          {doc && needsRevision && (
            <a href={getFileUrl(doc.fileUrl)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-ci-yellow-900 underline underline-offset-4">
              <XCircle className="h-4 w-4" />
              ดูไฟล์เดิมที่ต้องแก้
            </a>
          )}
          <label
            className={`mt-3 flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ci-blue-500 ${
              needsRevision ? "border-ci-yellow-400 hover:bg-ci-yellow-50" : "border-stone-300 hover:border-ci-green-600 hover:bg-ci-green-50/50"
            } ${uploading || locked ? "pointer-events-none opacity-60" : ""}`}
          >
            {uploading ? <Loader2 className="h-7 w-7 animate-spin text-ci-green-700" /> : <Upload className="h-7 w-7 text-stone-400" />}
            <span className="mt-1 font-bold text-stone-800">{uploading ? "กำลังอัปโหลด..." : "เลือกไฟล์ หรือถ่ายรูปเอกสาร"}</span>
            <span className="text-sm text-stone-500">{hint}</span>
            <span className="text-xs text-stone-400">PDF หรือรูปภาพ ขนาดไม่เกิน 10 MB</span>
            {picker}
          </label>
        </>
      )}
    </div>
  );
}

/** Load failed: say so and offer the one thing to do. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className={`${panel} flex flex-col items-center gap-4 px-6 py-16 text-center`}>
      <p className="text-stone-600">โหลด{what}ไม่สำเร็จ</p>
      <button type="button" onClick={onRetry} className={quietButton}>
        <RefreshCw aria-hidden className="h-4 w-4" />
        ลองอีกครั้ง
      </button>
    </div>
  );
}
