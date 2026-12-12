"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Loader2, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/admin/ui";

/* Upload an .xlsx / .csv, preview what it will change, then import. The endpoint answers
   GET with the template, and POST (file + mode=preview|commit) with the rows below. */

type Action = "create" | "update" | "unchanged" | "skip" | "error";
type PreviewRow = { rowNo: number; label: string; sub?: string; action: Action; errors: string[] };
type Preview = {
  committed: boolean;
  summary: { total: number; create: number; update: number; unchanged: number; skip?: number; error: number };
  rows: PreviewRow[];
};

const ACTION: Record<Action, { label: string; badge: string }> = {
  error: { label: "ผิดพลาด", badge: "badge badge-danger" },
  create: { label: "เพิ่มใหม่", badge: "badge badge-success" },
  update: { label: "อัปเดต", badge: "badge badge-info" },
  unchanged: { label: "ไม่เปลี่ยนแปลง", badge: "badge badge-muted" },
  skip: { label: "ข้าม", badge: "badge badge-muted" },
};
const ORDER: Action[] = ["error", "create", "update", "unchanged", "skip"];

export function ImportModal({
  title,
  endpoint,
  hint,
  createLabel = "เพิ่มใหม่",
  onClose,
  onImported,
}: {
  title: string;
  endpoint: string;
  /** One line under the drop zone: what the file should hold. */
  hint: React.ReactNode;
  /** What "create" means on this page, e.g. "จัดห้องใหม่". */
  createLabel?: string;
  onClose: () => void;
  onImported: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [dragging, setDragging] = useState(false);
  const labels = { ...ACTION, create: { ...ACTION.create, label: createLabel } };

  const send = async (f: File, mode: "preview" | "commit") => {
    const body = new FormData();
    body.append("file", f);
    body.append("mode", mode);
    const res = await fetch(endpoint, { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "อ่านไฟล์ไม่สำเร็จ");
    return data as Preview;
  };

  const choose = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) { toast.error("รองรับเฉพาะไฟล์ .xlsx และ .csv"); return; }
    setFile(f);
    setPreview(null);
    setBusy("preview");
    try { setPreview(await send(f, "preview")); }
    catch (e) { toast.error((e as Error).message); setFile(null); }
    setBusy(null);
  };

  const commit = async () => {
    if (!file) return;
    setBusy("commit");
    try {
      const done = await send(file, "commit");
      const { create, update } = done.summary;
      toast.success(`นำเข้าสำเร็จ: ${createLabel} ${create} · อัปเดต ${update} รายการ`);
      onImported();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(null);
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const writes = preview ? preview.summary.create + preview.summary.update : 0;
  const rows = preview ? [...preview.rows].sort((a, b) => ORDER.indexOf(a.action) - ORDER.indexOf(b.action) || a.rowNo - b.rowNo) : [];

  return (
    <Modal
      title={title}
      subtitle={file?.name}
      onClose={busy ? () => {} : onClose}
      size="lg"
      footer={
        preview ? (
          <>
            <button type="button" onClick={reset} disabled={!!busy} className="btn flex-1">
              <RotateCcw />
              เลือกไฟล์ใหม่
            </button>
            <button type="button" onClick={commit} disabled={!!busy || writes === 0} className="btn btn-dark flex-1">
              {busy === "commit" ? <Loader2 className="animate-spin" /> : <Upload />}
              {busy === "commit" ? "กำลังนำเข้า..." : writes === 0 ? "ไม่มีรายการที่ต้องบันทึก" : `นำเข้า ${writes} รายการ`}
            </button>
          </>
        ) : (
          <button type="button" onClick={onClose} disabled={!!busy} className="btn flex-1">ยกเลิก</button>
        )
      }
    >
      {!preview ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); }}
            disabled={!!busy}
            className={`flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging ? "border-ci-green-600 bg-ci-green-50" : "border-stone-200 hover:border-stone-400 hover:bg-stone-50"
            }`}
          >
            {busy === "preview" ? (
              <Loader2 className="h-8 w-8 animate-spin text-stone-400" aria-hidden />
            ) : (
              <FileSpreadsheet className="h-8 w-8 text-stone-400" aria-hidden />
            )}
            <span className="font-bold text-stone-800">{busy === "preview" ? "กำลังตรวจไฟล์..." : "ลากไฟล์มาวาง หรือคลิกเพื่อเลือก"}</span>
            <span className="text-sm text-stone-500">.xlsx หรือ .csv ไม่เกิน 5 MB</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="hidden"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <div className="flex flex-col gap-3 rounded-2xl bg-stone-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-stone-600">{hint}</p>
            <a href={endpoint} download className="btn btn-sm shrink-0">
              <Download />
              ดาวน์โหลด template
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {ORDER.map((a) => {
              const n = preview.summary[a] ?? 0;
              return n > 0 ? (
                <span key={a} className={labels[a].badge}>
                  {labels[a].label} {n}
                </span>
              ) : null;
            })}
          </div>
          {preview.summary.error > 0 && (
            <p className="rounded-xl bg-ci-orange-50 px-3 py-2 text-sm text-ci-orange-700">
              มี {preview.summary.error} แถวที่ผิดพลาด แถวเหล่านี้จะถูกข้าม แก้ในไฟล์แล้วอัปโหลดใหม่ หรือกดนำเข้าเฉพาะแถวที่ถูกต้อง
            </p>
          )}
          <ul className="max-h-[22rem] divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-100">
            {rows.map((r) => (
              <li key={r.rowNo} className="flex items-start gap-3 px-3 py-2.5">
                <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-stone-400">แถว {r.rowNo}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-stone-800">{r.label}</p>
                  {r.sub && <p className="truncate text-sm tabular-nums text-stone-500">{r.sub}</p>}
                  {r.errors.map((e) => (
                    <p key={e} className="text-sm text-ci-orange-700">{e}</p>
                  ))}
                </div>
                <span className={`${labels[r.action].badge} shrink-0`}>{labels[r.action].label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
