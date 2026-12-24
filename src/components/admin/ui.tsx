"use client";

import { useEffect } from "react";
import { Eye, FileText, X } from "lucide-react";
import { getFileUrl } from "@/lib/utils";

/** Page title row: optional chip, large title, description, actions on the right. */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string;
  description?: string;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <span className="chip mb-3 text-sm">{eyebrow}</span>}
        <h1 className="text-xl font-bold text-stone-900">{title}</h1>
        {description && <p className="mt-2 text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageLoader() {
  return (
    <div className="flex justify-center py-24" role="status" aria-label="กำลังโหลด">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-ci-green-600 border-t-transparent" />
    </div>
  );
}

/** Frosted-backdrop dialog. Closes on Escape and on backdrop click. */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = "sm",
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const width = size === "lg" ? "max-w-xl" : size === "md" ? "max-w-md" : "max-w-sm";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`modal ${width}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-stone-900">{title}</h3>
            {subtitle && <p className="truncate text-sm text-stone-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="icon-btn -mr-2 -mt-1">
            <X />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="flex gap-2 px-6 pb-6 pt-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Status filter for a table's toolbar, with the number of rows in each status. */
export function StatusFilter({
  value,
  onChange,
  total,
  options,
}: {
  /** "" shows every status. */
  value: string;
  onChange: (value: string) => void;
  total: number;
  options: { value: string; label: string; count: number }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="กรองตามสถานะ"
      className="field field-sm min-w-0 flex-1 sm:w-56 sm:flex-none"
    >
      <option value="">ทุกสถานะ ({total})</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label} ({o.count})</option>
      ))}
    </select>
  );
}

/** Side note under a status badge (e.g. the reviewer's remark). */
export function Remark({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <span className="max-w-40 truncate text-sm text-stone-400" title={text}>
      {text}
    </span>
  );
}

/** Required documents with an open link for the ones uploaded. */
export function DocumentList({
  docs,
  types,
  labels,
}: {
  docs: { type: string; fileUrl: string }[];
  types: readonly string[];
  labels: Record<string, string>;
}) {
  return (
    <ul className="space-y-2">
      {types.map((type) => {
        const doc = docs.find((d) => d.type === type);
        return (
          <li
            key={type}
            className={`flex items-center gap-3 rounded-2xl border p-3 ${doc ? "border-stone-200 bg-white" : "border-dashed border-stone-200 bg-stone-50"}`}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${doc ? "bg-stone-100 text-stone-700" : "bg-white text-stone-300"}`}>
              <FileText className="h-4 w-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block font-bold ${doc ? "text-stone-900" : "text-stone-400"}`}>{labels[type] ?? type}</span>
              <span className="text-sm text-stone-400">{doc ? "อัปโหลดแล้ว" : "ยังไม่ได้อัปโหลด"}</span>
            </span>
            {doc ? (
              <a href={getFileUrl(doc.fileUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-dark btn-sm">
                <Eye />
                เปิดดู
              </a>
            ) : (
              <span className="badge badge-muted">ไม่มีไฟล์</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
