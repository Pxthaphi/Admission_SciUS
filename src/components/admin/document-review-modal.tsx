"use client";

import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  Check, ChevronLeft, ChevronRight, Download, ExternalLink, FileText, FileWarning,
  Loader2, MapPin, MessageSquareText, RotateCcw, RotateCw, School, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { getFileUrl } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/status-badge";
import { PdfPages } from "./pdf-pages";

export type ReviewDoc = { type: string; fileUrl: string };

export type ReviewRow = {
  id: number;
  examId: string;
  firstName: string;
  lastName: string;
  school: string;
  province: string;
  status: string;
  remark: string | null;
  revisionDocTypes: string[];
  documents: ReviewDoc[];
  /** The files to review for this applicant; falls back to the modal's docTypes. */
  docTypes?: string[];
  /** Round-two choices, shown beside the files when present. */
  intent?: "PENDING" | "CONFIRMED" | "WAIVED";
  intentAt?: string | null;
  feeOption?: "PAY" | "EXEMPT" | null;
};

export type ReviewResult = { status: string; remark: string; revisionDocTypes: string[] };

type Decision = "pass" | "fail";

type Props = {
  rows: ReviewRow[];
  startIndex: number;
  docTypes: readonly string[];
  labels: Record<string, string>;
  readOnly?: boolean;
  /** Persist the review; resolve true when saved. */
  onSave: (row: ReviewRow, result: ReviewResult) => Promise<boolean>;
  onClose: () => void;
};

/** Unsaved review of one applicant. Kept per applicant while the modal is open. */
type Draft = { decisions: Record<string, Decision>; notes: Record<string, string>; active: string };

const QUICK_REASONS = ["ไฟล์ไม่ชัด อ่านไม่ออก", "เอกสารไม่ครบถ้วน", "ลายมือชื่อไม่ครบ", "อัปโหลดผิดไฟล์", "ข้อมูลไม่ตรงกับผู้สมัคร"];

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/*
 * The API stores one remark per applicant. Per-file notes are kept in it as one block per
 * file, "<label>: <note>", so the student sees which file each note is about, and so the
 * notes can be read back into their files here. Text that names no file (older remarks)
 * goes to the first failed file, else the first file.
 */
function composeRemark(notes: Record<string, string>, docTypes: readonly string[], labels: Record<string, string>) {
  return docTypes
    .filter((t) => notes[t]?.trim())
    .map((t) => `${labels[t] ?? t}: ${notes[t].trim()}`)
    .join("\n");
}

function parseRemark(remark: string | null, docTypes: readonly string[], labels: Record<string, string>, fallback: string) {
  const blocks: Record<string, string[]> = {};
  const loose: string[] = [];
  let current: string | null = null;
  for (const line of (remark ?? "").split("\n")) {
    const type = docTypes.find((t) => line.startsWith(`${labels[t] ?? t}:`));
    if (type) {
      current = type;
      (blocks[type] ??= []).push(line.slice(`${labels[type] ?? type}:`.length).trim());
    } else if (current) blocks[current].push(line);
    else if (line.trim()) loose.push(line.trim());
  }
  if (loose.length) (blocks[fallback] ??= []).unshift(...loose);
  const notes: Record<string, string> = {};
  for (const [t, lines] of Object.entries(blocks)) {
    const text = lines.join("\n").trim();
    if (text) notes[t] = text;
  }
  return notes;
}

function initialDraft(row: ReviewRow, docTypes: readonly string[], labels: Record<string, string>): Draft {
  const uploaded = docTypes.filter((t) => row.documents.some((d) => d.type === t));
  const decisions: Record<string, Decision> =
    row.status === "APPROVED"
      ? Object.fromEntries(uploaded.map((t) => [t, "pass"]))
      : row.status === "REVISION"
        ? Object.fromEntries(uploaded.map((t) => [t, row.revisionDocTypes.includes(t) ? "fail" : "pass"]))
        : {};
  const fallback = row.revisionDocTypes[0] ?? uploaded[0] ?? docTypes[0];
  return { decisions, notes: parseRemark(row.remark, docTypes, labels, fallback), active: uploaded[0] ?? docTypes[0] };
}

/** What a draft would save: any fail → REVISION (those files go back), all pass → APPROVED. */
function outcome(row: ReviewRow, draft: Draft, docTypes: readonly string[], labels: Record<string, string>) {
  const failed = docTypes.filter((t) => draft.decisions[t] === "fail");
  const allPass = docTypes.every((t) => row.documents.some((d) => d.type === t) && draft.decisions[t] === "pass");
  const status = failed.length ? "REVISION" : allPass ? "APPROVED" : "PENDING";
  return { status, failed, remark: composeRemark(draft.notes, docTypes, labels) };
}

function isDirty(row: ReviewRow, draft: Draft, docTypes: readonly string[], labels: Record<string, string>) {
  const a = outcome(row, initialDraft(row, docTypes, labels), docTypes, labels);
  const b = outcome(row, draft, docTypes, labels);
  return a.status !== b.status || a.remark !== b.remark || !sameSet(a.failed, b.failed);
}

/**
 * Full-screen review workspace: applicant + document list on the left, the file in the
 * middle, per-file pass/fail and note on the right. The modal stays open while moving
 * between applicants; unsaved work is kept per applicant until it is saved or the modal closes.
 */
export function DocumentReviewModal({ rows, startIndex, docTypes, labels, readOnly = false, onSave, onClose }: Props) {
  const [index, setIndex] = useState(startIndex);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [files] = useState(createFileCache);

  const row = rows[index] as ReviewRow | undefined;
  const total = rows.length;
  const typesOf = (r: ReviewRow): readonly string[] => r.docTypes ?? docTypes;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => () => files.dispose(), [files]);
  // Load this applicant's files and the neighbours' so moving between them is instant.
  useEffect(() => {
    for (const r of [rows[index], rows[index + 1], rows[index - 1]])
      r?.documents.forEach((d) => files.load(getFileUrl(d.fileUrl)));
  }, [rows, index, files]);

  const draft = row ? (drafts[row.id] ?? initialDraft(row, typesOf(row), labels)) : null;
  const unsaved = readOnly ? [] : rows.filter((r) => drafts[r.id] && isDirty(r, drafts[r.id], typesOf(r), labels));

  const update = (fn: (d: Draft) => Draft) => {
    if (!row) return;
    setDrafts((prev) => ({ ...prev, [row.id]: fn(prev[row.id] ?? initialDraft(row, typesOf(row), labels)) }));
  };
  const go = (delta: number) => setIndex((i) => Math.min(total - 1, Math.max(0, i + delta)));

  const close = async () => {
    if (unsaved.length) {
      const r = await Swal.fire({
        icon: "warning",
        title: "ยังไม่ได้บันทึก",
        html:
          unsaved.length === 1
            ? `ผลตรวจของ <b>${escapeHtml(unsaved[0].firstName)}</b> ยังไม่ได้บันทึก<br/>ถ้าปิดตอนนี้ ผลตรวจจะหายไป`
            : `มีผลตรวจ <b>${unsaved.length} คน</b> ที่ยังไม่ได้บันทึก<br/>ถ้าปิดตอนนี้ ผลตรวจจะหายไป`,
        showCancelButton: true,
        reverseButtons: true,
        confirmButtonText: "ปิดเลย",
        cancelButtonText: "ตรวจต่อ",
        confirmButtonColor: "#d8441a",
      });
      if (!r.isConfirmed) return;
    }
    onClose();
  };

  if (!row || !draft) return null;
  return (
    <ReviewDialog
      row={row}
      draft={draft}
      index={index}
      total={total}
      docTypes={typesOf(row)}
      labels={labels}
      readOnly={readOnly}
      files={files}
      unsavedCount={unsaved.length}
      update={update}
      go={go}
      close={close}
      onSave={onSave}
      onSaved={(id) =>
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        })
      }
    />
  );
}

/** The open dialog. Not keyed by applicant: only its body swaps, the frame stays. */
function ReviewDialog({
  row, draft, index, total, docTypes, labels, readOnly, files, unsavedCount, update, go, close, onSave, onSaved,
}: {
  row: ReviewRow;
  draft: Draft;
  index: number;
  total: number;
  docTypes: readonly string[];
  labels: Record<string, string>;
  readOnly: boolean;
  files: FileCache;
  unsavedCount: number;
  update: (fn: (d: Draft) => Draft) => void;
  go: (delta: number) => void;
  close: () => void;
  onSave: Props["onSave"];
  onSaved: (rowId: number) => void;
}) {
  const [saving, setSaving] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const { decisions, notes, active } = draft;
  const docOf = (t: string) => row.documents.find((d) => d.type === t);
  const label = (t: string) => labels[t] ?? t;
  const { status, failed, remark } = outcome(row, draft, docTypes, labels);
  const dirty = !readOnly && isDirty(row, draft, docTypes, labels);
  const missingNotes = failed.filter((t) => !notes[t]?.trim());
  const canSave = !readOnly && dirty && !missingNotes.length && !saving;
  const reviewed = docTypes.filter((t) => decisions[t]).length;
  const activeDoc = docOf(active);
  const note = notes[active] ?? "";
  const noteLines = note.split("\n").map((l) => l.trim()).filter(Boolean);

  const setActive = (t: string) => update((d) => ({ ...d, active: t }));
  const setNote = (t: string, value: string) => update((d) => ({ ...d, notes: { ...d.notes, [t]: value } }));
  const decide = (type: string, value: Decision) => {
    if (readOnly || !docOf(type)) return;
    const next = decisions[type] === value ? undefined : value;
    update((d) => {
      const decisionsNext = { ...d.decisions };
      if (next) decisionsNext[type] = next;
      else delete decisionsNext[type];
      return { ...d, decisions: decisionsNext };
    });
    // A failed file needs a note: put the cursor there.
    if (next === "fail" && !notes[type]?.trim()) requestAnimationFrame(() => noteRef.current?.focus());
  };
  const toggleReason = (reason: string) =>
    setNote(active, (noteLines.includes(reason) ? noteLines.filter((l) => l !== reason) : [...noteLines, reason]).join("\n"));

  const save = async (andNext: boolean) => {
    if (!canSave) return;
    setSaving(true);
    const ok = await onSave(row, { status, remark, revisionDocTypes: status === "REVISION" ? failed : [] });
    setSaving(false);
    if (!ok) return;
    onSaved(row.id);
    if (andNext) go(1);
  };

  // Keyboard: ←/→ applicant, ↑/↓ document, Y pass, N fail, Esc close (or leave the note field).
  // Re-subscribed every render so the handler always sees the current state.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".swal2-container")) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select")) {
        if (e.key === "Escape") (t as HTMLElement).blur();
        return;
      }
      const i = docTypes.indexOf(active);
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowDown") setActive(docTypes[Math.min(docTypes.length - 1, i + 1)]);
      else if (e.key === "ArrowUp") setActive(docTypes[Math.max(0, i - 1)]);
      else if (e.key.toLowerCase() === "y") decide(active, "pass");
      else if (e.key.toLowerCase() === "n") decide(active, "fail");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const actions = readOnly ? null : (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 lg:grid-cols-1">
      <button type="button" onClick={() => save(true)} disabled={!canSave || index === total - 1} className="btn btn-dark">
        {saving ? <Loader2 className="animate-spin" /> : null}
        บันทึกและไปคนถัดไป
        <ChevronRight />
      </button>
      <button type="button" onClick={() => save(false)} disabled={!canSave} className="btn order-first !bg-white/10 !text-white !shadow-none hover:!bg-white/15 lg:order-none">
        บันทึก
      </button>
      {missingNotes.length > 0 && (
        <p className="col-span-full text-center text-xs text-ci-orange-400">ใส่หมายเหตุของ{missingNotes.map(label).join(", ")}ก่อนบันทึก</p>
      )}
    </div>
  );

  return (
    <div className="modal-backdrop !p-0 sm:!p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ตรวจสอบเอกสาร"
        onClick={(e) => e.stopPropagation()}
        className="modal scroll-dark flex h-full max-h-none w-full max-w-[90rem] overflow-hidden !rounded-none bg-stone-900 text-stone-100 sm:h-[calc(100svh-2rem)] sm:!rounded-3xl"
      >
        {/* Top bar: stays put while the applicant changes */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4">
          <button type="button" onClick={close} aria-label="ปิด" className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white">
            <X />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <p className="min-w-0 truncate text-sm text-stone-400">
              <span className="hidden sm:inline">
                ตรวจสอบเอกสาร <span className="text-stone-600">/</span>{" "}
              </span>
              <span className="font-bold text-white" aria-live="polite">
                {row.firstName} {row.lastName}
              </span>
            </p>
            {dirty && (
              <span className="inline-flex h-6 shrink-0 items-center gap-2 rounded-full bg-ci-yellow-400/10 px-2 text-xs text-ci-yellow-300">
                <span className="h-2 w-2 rounded-full bg-ci-yellow-400" aria-hidden />
                ยังไม่บันทึก
              </span>
            )}
          </div>
          {unsavedCount > (dirty ? 1 : 0) && (
            <span className="hidden text-xs text-stone-500 md:inline">ค้างบันทึก {unsavedCount} คน</span>
          )}
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="ผู้สมัครก่อนหน้า" className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white">
              <ChevronLeft />
            </button>
            <span className="min-w-16 text-center text-sm tabular-nums text-stone-400">
              {index + 1} / {total}
            </span>
            <button type="button" onClick={() => go(1)} disabled={index === total - 1} aria-label="ผู้สมัครถัดไป" className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white">
              <ChevronRight />
            </button>
          </div>
        </header>

        <div
          key={row.id}
          className="swap-in grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(24rem,1fr)_auto] overflow-y-auto lg:grid-cols-[16rem_minmax(0,1fr)_20rem] lg:grid-rows-1 lg:overflow-hidden"
        >
          {/* Left: applicant + documents */}
          <aside className="flex flex-col gap-6 p-4 lg:overflow-y-auto lg:p-6">
            <div>
              <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-white">
                {row.firstName.trim().charAt(0)}
              </span>
              <h2 className="mt-4 text-lg font-bold text-white">
                {row.firstName} {row.lastName}
              </h2>
              <p className="text-sm tabular-nums text-stone-400">เลขประจำตัวสอบ {row.examId}</p>
              <ul className="mt-2 space-y-1 text-sm text-stone-400">
                <li className="flex items-center gap-2">
                  <School className="h-4 w-4 shrink-0 text-stone-500" aria-hidden />
                  <span className="truncate">{row.school}</span>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-stone-500" aria-hidden />
                  {row.province}
                </li>
              </ul>
              {row.intent && <Choices row={row} />}
            </div>

            <nav aria-label="เอกสาร">
              <p className="mb-2 text-xs font-bold text-stone-500">
                เอกสาร · ตรวจแล้ว {reviewed}/{docTypes.length}
              </p>
              <ul className="space-y-1">
                {docTypes.map((t) => (
                  <li key={t}>
                    <button
                      type="button"
                      onClick={() => setActive(t)}
                      aria-current={active === t ? "true" : undefined}
                      className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors ${
                        active === t ? "bg-white/10 text-white" : "text-stone-400 hover:bg-white/5 hover:text-stone-200"
                      }`}
                    >
                      <FileText className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="flex-1 truncate">{label(t)}</span>
                      {notes[t]?.trim() && <MessageSquareText className="h-4 w-4 shrink-0 text-stone-500" aria-label="มีหมายเหตุ" />}
                      <DocMark has={!!docOf(t)} decision={decisions[t]} />
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-auto hidden space-y-2 text-xs text-stone-500 lg:block">
              <p className="font-bold">คีย์ลัด</p>
              <p className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
                <Kbd>Y</Kbd> ผ่าน
                <Kbd>N</Kbd> ไม่ผ่าน
                <Kbd>↑ ↓</Kbd> เปลี่ยนเอกสาร
                <Kbd>← →</Kbd> ผู้สมัครคนอื่น
              </p>
            </div>
          </aside>

          {/* Middle: the file */}
          <section className="min-h-0 px-4 lg:px-0 lg:py-4">
            <Viewer key={active} doc={activeDoc} label={label(active)} files={files} />
          </section>

          {/* Right: decision + note for the open file, then the summary; actions pinned below */}
          <aside className="flex flex-col lg:min-h-0 lg:overflow-hidden">
            <div className="flex flex-col gap-6 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:p-6">
              <div>
                <p className="mb-2 text-xs font-bold text-stone-500">ผลตรวจ · {label(active)}</p>
                <div className="grid grid-cols-2 gap-2">
                  <DecisionButton tone="pass" selected={decisions[active] === "pass"} disabled={readOnly || !activeDoc} onClick={() => decide(active, "pass")} />
                  <DecisionButton tone="fail" selected={decisions[active] === "fail"} disabled={readOnly || !activeDoc} onClick={() => decide(active, "fail")} />
                </div>
                {!activeDoc && <p className="mt-2 text-xs text-stone-500">นักเรียนยังไม่ได้อัปโหลดไฟล์นี้</p>}
              </div>

              {activeDoc && (
                <div>
                  <label htmlFor="review-note" className="mb-1 flex items-center gap-1 text-sm text-stone-400">
                    หมายเหตุไฟล์นี้ถึงนักเรียน
                    {decisions[active] === "fail" ? <span className="text-ci-orange-400">*</span> : <span className="text-xs text-stone-600">(ไม่บังคับ)</span>}
                  </label>
                  <textarea
                    ref={noteRef}
                    id="review-note"
                    value={note}
                    onChange={(e) => setNote(active, e.target.value)}
                    readOnly={readOnly}
                    rows={3}
                    placeholder={decisions[active] === "fail" ? `บอกนักเรียนว่าต้องแก้อะไรใน${label(active)}...` : "เช่น ข้อความถึงนักเรียน"}
                    className={`max-h-52 min-h-24 w-full resize-none rounded-xl border bg-white/5 px-3 py-2 text-sm [field-sizing:content] text-white placeholder:text-stone-500 focus:outline-none ${
                      decisions[active] === "fail" && !note.trim() ? "border-ci-orange-400/50 focus:border-ci-orange-400" : "border-white/10 focus:border-white/30"
                    }`}
                  />
                  {!readOnly && decisions[active] === "fail" && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {QUICK_REASONS.map((r) => {
                        const on = noteLines.includes(r);
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => toggleReason(r)}
                            aria-pressed={on}
                            className={`h-6 rounded-full px-2 text-xs transition-colors ${
                              on ? "bg-white text-stone-900" : "bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            {on ? "✓" : "+"} {r}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <section aria-label="สรุปก่อนบันทึก" className="rounded-2xl bg-white/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-stone-400">สถานะหลังบันทึก</span>
                  <StatusBadge status={status} />
                </div>
                <ul className="mt-4 space-y-1">
                  {docTypes.map((t) => {
                    const n = notes[t]?.trim();
                    const needsNote = decisions[t] === "fail" && !n;
                    return (
                      <li key={t}>
                        <button
                          type="button"
                          onClick={() => setActive(t)}
                          className={`-mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/5 ${
                            active === t ? "bg-white/5" : ""
                          }`}
                        >
                          <span className="mt-1">
                            <DocMark compact has={!!docOf(t)} decision={decisions[t]} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm text-stone-200">{label(t)}</span>
                            {!docOf(t) ? (
                              <span className="text-xs text-stone-500">นักเรียนยังไม่ได้อัปโหลด</span>
                            ) : n ? (
                              <span className="line-clamp-2 whitespace-pre-line text-xs text-stone-400">{n}</span>
                            ) : needsNote ? (
                              <span className="text-xs text-ci-orange-400">ยังไม่ได้ใส่หมายเหตุ</span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-xs text-stone-500">
                  {status === "APPROVED"
                    ? "เอกสารทุกไฟล์ผ่าน ผู้สมัครจะไปขั้นตอนสิทธิ์สอบ"
                    : status === "REVISION"
                      ? `ส่งกลับให้นักเรียนแก้ ${failed.map(label).join(", ")} พร้อมหมายเหตุของแต่ละไฟล์`
                      : "ตรวจให้ครบทุกไฟล์เพื่อสรุปผล"}
                </p>
              </section>
            </div>

            {actions && <div className="hidden shrink-0 border-t border-white/10 p-4 lg:block lg:px-6">{actions}</div>}
          </aside>
        </div>

        {/* Phones/tablets: the actions stay at the bottom of the screen while the page scrolls */}
        {actions && <div className="shrink-0 border-t border-white/10 bg-stone-900 p-4 lg:hidden">{actions}</div>}
      </div>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The applicant's round-two choices: confirm or give up, then pay or ask for an exemption. */
function Choices({ row }: { row: ReviewRow }) {
  const date = row.intentAt
    ? new Date(row.intentAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })
    : null;
  const intent =
    row.intent === "WAIVED"
      ? { text: "สละสิทธิ์", tone: "bg-ci-orange-500/15 text-ci-orange-300" }
      : row.intent === "CONFIRMED"
        ? { text: "ยืนยันสิทธิ์", tone: "bg-ci-green-500/15 text-ci-green-300" }
        : { text: "ยังไม่เลือก", tone: "bg-white/10 text-stone-400" };
  const fee = row.intent !== "CONFIRMED" ? null : row.feeOption === "EXEMPT" ? "ขอยกเว้นค่าธรรมเนียม" : row.feeOption === "PAY" ? "ชำระค่าธรรมเนียม" : "ยังไม่เลือกค่าธรรมเนียม";
  return (
    <dl className="mt-4 space-y-2 rounded-xl bg-white/5 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-stone-500">สิทธิ์สอบรอบสอง</dt>
        <dd className={`inline-flex h-6 items-center rounded-full px-2 text-xs font-bold ${intent.tone}`}>{intent.text}</dd>
      </div>
      {date && row.intent !== "PENDING" && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-stone-500">เมื่อ</dt>
          <dd className="text-stone-300">{date}</dd>
        </div>
      )}
      {fee && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-stone-500">ค่าธรรมเนียม</dt>
          <dd className="text-right text-stone-300">{fee}</dd>
        </div>
      )}
    </dl>
  );
}

function DocMark({ has, decision, compact = false }: { has: boolean; decision: Decision | undefined; compact?: boolean }) {
  if (!has)
    return compact ? (
      <span className="block h-4 w-4 shrink-0 rounded-full border border-dashed border-stone-600" aria-label="ไม่มีไฟล์" />
    ) : (
      <span className="text-xs text-stone-600">ไม่มีไฟล์</span>
    );
  if (decision === "pass")
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ci-green-500 text-stone-900" aria-label="ผ่าน">
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  if (decision === "fail")
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ci-orange-500 text-stone-900" aria-label="ไม่ผ่าน">
        <X className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-label="ยังไม่ตรวจ">
      <span className="h-2 w-2 rounded-full bg-stone-600" />
    </span>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-white/10 px-1 font-sans text-xs text-stone-300">{children}</kbd>;
}

function DecisionButton({ tone, selected, disabled, onClick }: { tone: Decision; selected: boolean; disabled: boolean; onClick: () => void }) {
  const pass = tone === "pass";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        selected
          ? pass
            ? "bg-ci-green-500 text-stone-900"
            : "bg-ci-orange-500 text-stone-900"
          : "bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      {pass ? <Check className="h-4 w-4" strokeWidth={3} /> : <X className="h-4 w-4" strokeWidth={3} />}
      {pass ? "ผ่าน" : "ไม่ผ่าน"}
    </button>
  );
}

type Loaded = { url: string; kind: "image" | "pdf" | "other" } | { error: true };
type FileCache = ReturnType<typeof createFileCache>;

/**
 * Files fetched once per modal session (as blobs, so a missing file shows a clear state
 * instead of a broken frame) and reused when coming back to an applicant.
 */
function createFileCache() {
  const done = new Map<string, Loaded>();
  const pending = new Map<string, Promise<Loaded>>();
  return {
    peek: (src: string) => done.get(src),
    load(src: string): Promise<Loaded> {
      const hit = done.get(src);
      if (hit) return Promise.resolve(hit);
      let p = pending.get(src);
      if (!p) {
        p = fetch(src)
          .then(async (res): Promise<Loaded> => {
            if (!res.ok) throw new Error(String(res.status));
            const blob = await res.blob();
            const kind = blob.type.startsWith("image/") ? "image" : blob.type === "application/pdf" ? "pdf" : "other";
            return { url: URL.createObjectURL(blob), kind };
          })
          .catch((): Loaded => ({ error: true }))
          .then((r) => {
            pending.delete(src);
            done.set(src, r);
            return r;
          });
        pending.set(src, p);
      }
      return p;
    },
    forget(src: string) {
      const hit = done.get(src);
      if (hit && "url" in hit) URL.revokeObjectURL(hit.url);
      done.delete(src);
    },
    dispose() {
      for (const v of done.values()) if ("url" in v) URL.revokeObjectURL(v.url);
      done.clear();
    },
  };
}

function Viewer({ doc, label, files }: { doc: ReviewDoc | undefined; label: string; files: FileCache }) {
  const src = doc ? getFileUrl(doc.fileUrl) : null;
  const [loaded, setLoaded] = useState<Loaded | null>(() => (src ? (files.peek(src) ?? null) : null));
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotate, setRotate] = useState(0);
  const [pages, setPages] = useState(0);
  const [pdfFailed, setPdfFailed] = useState(false);

  useEffect(() => {
    if (!src) return;
    let live = true;
    files.load(src).then((r) => live && setLoaded(r));
    return () => {
      live = false;
    };
  }, [src, files, attempt]);

  const retry = () => {
    if (!src) return;
    files.forget(src);
    setLoaded(null);
    setPdfFailed(false);
    setAttempt((a) => a + 1);
  };

  const ext = doc?.fileUrl.split(".").pop()?.toUpperCase();
  const kind = loaded && "url" in loaded ? loaded.kind : null;
  const zoomable = kind === "image" || (kind === "pdf" && !pdfFailed);

  return (
    <div className="flex h-full min-h-[24rem] flex-col overflow-hidden rounded-3xl bg-stone-800">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-white/5 pl-4 pr-2">
        <p className="min-w-0 flex-1 truncate text-sm font-bold text-white">{label}</p>
        {ext && doc && <span className="hidden rounded-md bg-white/10 px-2 text-xs leading-6 text-stone-300 sm:inline">{ext}</span>}
        {kind === "pdf" && pages > 1 && <span className="hidden text-xs text-stone-400 sm:inline">{pages} หน้า</span>}
        {zoomable && (
          <>
            <ToolButton label="ซูมออก" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}>
              <ZoomOut />
            </ToolButton>
            <button type="button" onClick={() => setZoom(1)} className="h-8 min-w-12 rounded-lg text-xs tabular-nums text-stone-400 hover:bg-white/10 hover:text-white" title="พอดีจอ">
              {Math.round(zoom * 100)}%
            </button>
            <ToolButton label="ซูมเข้า" onClick={() => setZoom((z) => Math.min(4, z * 1.25))}>
              <ZoomIn />
            </ToolButton>
            <ToolButton label="หมุน" onClick={() => setRotate((r) => (r + 90) % 360)}>
              <RotateCw />
            </ToolButton>
          </>
        )}
        {src && (
          <>
            <a href={src} target="_blank" rel="noopener noreferrer" className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white" aria-label="เปิดในแท็บใหม่" title="เปิดในแท็บใหม่">
              <ExternalLink />
            </a>
            <a href={src} download className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white" aria-label="ดาวน์โหลด" title="ดาวน์โหลด">
              <Download />
            </a>
          </>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-auto">
        {!doc ? (
          <Empty icon={<FileText className="h-6 w-6" />} title="ยังไม่มีไฟล์" text="นักเรียนยังไม่ได้อัปโหลดเอกสารนี้" />
        ) : !loaded ? (
          <div className="absolute inset-0 flex items-center justify-center text-stone-500">
            <Loader2 className="h-6 w-6 animate-spin" aria-label="กำลังโหลด" />
          </div>
        ) : "error" in loaded ? (
          <Empty icon={<FileWarning className="h-6 w-6" />} title="เปิดไฟล์ไม่ได้" text="ไม่พบไฟล์ในระบบจัดเก็บ หรือการเชื่อมต่อมีปัญหา">
            <button type="button" onClick={retry} className="btn btn-sm mt-4 !bg-white/10 !text-white !shadow-none hover:!bg-white/15">
              <RotateCcw />
              ลองอีกครั้ง
            </button>
          </Empty>
        ) : loaded.kind === "pdf" && !pdfFailed ? (
          <PdfPages url={loaded.url} zoom={zoom} rotate={rotate} label={label} onPages={setPages} onError={() => setPdfFailed(true)} />
        ) : loaded.kind === "image" ? (
          <div className="flex min-h-full items-center justify-center p-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- blob URL from the proxy, not optimisable */}
            <img
              src={loaded.url}
              alt={label}
              style={{ transform: `rotate(${rotate}deg)`, width: zoom === 1 ? undefined : `${zoom * 100}%` }}
              className={`rounded-lg shadow-2xl transition-transform duration-300 ${zoom === 1 ? "max-h-[calc(100svh-14rem)] max-w-full object-contain" : "max-w-none"}`}
            />
          </div>
        ) : (
          <Empty icon={<FileText className="h-6 w-6" />} title="แสดงตัวอย่างไม่ได้" text="ไฟล์ชนิดนี้ต้องดาวน์โหลดเพื่อเปิดดู" />
        )}
      </div>
    </div>
  );
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="icon-btn text-stone-400 hover:bg-white/10 hover:text-white">
      {children}
    </button>
  );
}

function Empty({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-stone-500">{icon}</span>
      <p className="font-bold text-stone-200">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-stone-500">{text}</p>
      {children}
    </div>
  );
}
