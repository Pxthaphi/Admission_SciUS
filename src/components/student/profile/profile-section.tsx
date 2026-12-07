"use client";

import { CheckCircle2, Loader2, Pencil } from "lucide-react";

/**
 * One block of the profile (personal, address, parent). Shows the values, or the form while
 * editing; while editing, the save bar stays in view: just above the floating tab bar on
 * phones and tablets, at the bottom of the screen on desktop.
 */
export function ProfileSection({
  id, title, missing, editing, locked, saving, onEdit, onCancel, onSave, hideEdit = false, children,
}: {
  id: string;
  title: string;
  /** Fields still empty (the ones that count). */
  missing: number;
  editing: boolean;
  /** Another section is being edited. */
  locked: boolean;
  saving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  /** The body offers its own way to start (empty section). */
  hideEdit?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 rounded-[1.75rem] bg-white ring-1 ring-stone-200/80">
      <header className="flex items-start gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-xl font-bold text-stone-900">
            {title}
          </h2>
          {!editing && (
            <p className="mt-1 flex items-center gap-2 text-sm">
              {missing > 0 ? (
                <>
                  <span aria-hidden className="h-2 w-2 rounded-full bg-ci-yellow-400" />
                  <span className="text-stone-600">ยังไม่ได้กรอก {missing} ช่อง</span>
                </>
              ) : (
                <>
                  <CheckCircle2 aria-hidden className="h-4 w-4 text-ci-green-600" />
                  <span className="text-stone-500">กรอกครบแล้ว</span>
                </>
              )}
            </p>
          )}
        </div>
        {!editing && !hideEdit && (
          <button
            type="button"
            onClick={onEdit}
            disabled={locked}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-stone-100 px-4 text-sm font-bold text-stone-800 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Pencil aria-hidden className="h-4 w-4" />
            แก้ไข
          </button>
        )}
      </header>

      <div className="px-5 pb-6 pt-5 sm:px-6">{children}</div>

      {editing && (
        <footer className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-10 flex gap-3 rounded-[1.75rem] border-t border-stone-200 bg-white/95 px-5 py-3 shadow-[0_-8px_24px_-16px_rgba(34,41,79,0.3)] backdrop-blur sm:px-6 lg:bottom-0 lg:rounded-t-none lg:pb-4 lg:shadow-none">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="h-12 flex-1 rounded-full bg-stone-100 font-bold text-stone-700 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 sm:flex-none sm:px-6"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-ci-green-700 font-bold text-white transition-colors hover:bg-ci-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 disabled:opacity-60 sm:ml-auto sm:flex-none sm:px-8"
          >
            {saving && <Loader2 aria-hidden className="h-5 w-5 animate-spin" />}
            บันทึก
          </button>
        </footer>
      )}
    </section>
  );
}

/** A value as read, or a quiet "not filled in yet". */
export function Value({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-sm text-stone-500">{label}</dt>
      <dd className={`mt-1 break-words ${empty ? "text-stone-400" : "text-stone-900"}`}>{empty ? "ยังไม่ได้กรอก" : children}</dd>
    </div>
  );
}
