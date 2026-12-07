"use client";

import { useState } from "react";

export type FieldKind = "text" | "tel" | "email" | "postal" | "select" | "date";

export type FieldSpec = {
  key: string;
  label: string;
  kind?: FieldKind;
  options?: readonly string[];
  autoComplete?: string;
  placeholder?: string;
  /** Spans both columns on wider screens. */
  wide?: boolean;
  /** Not counted when telling the student what is still missing. */
  optional?: boolean;
};

const PHONE = /^0\d{8,9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same rules as the API, so most mistakes are caught before saving. */
export function validate(spec: FieldSpec, value: string): string | null {
  if (!value) return null;
  if (spec.kind === "tel" && !PHONE.test(value.replace(/\D/g, ""))) return "ใส่เบอร์ 9–10 หลัก ขึ้นต้นด้วย 0";
  if (spec.kind === "email" && !EMAIL.test(value)) return "รูปแบบอีเมลไม่ถูกต้อง";
  if (spec.kind === "postal" && !/^\d{5}$/.test(value)) return "ใส่ตัวเลข 5 หลัก";
  return null;
}

export function Field({
  spec, value, error, onChange,
}: {
  spec: FieldSpec;
  value: string;
  error?: string | null;
  onChange: (value: string) => void;
}) {
  const id = `f-${spec.key}`;
  const describedBy = error ? `${id}-error` : undefined;
  const common = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    className: "field",
  } as const;

  let control: React.ReactNode;
  if (spec.kind === "date") {
    control = <ThaiDateField id={id} value={value} onChange={onChange} invalid={!!error} />;
  } else if (spec.kind === "select") {
    control = (
      <select
        {...common}
        className={`field ${value ? "" : "text-stone-400"}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={spec.autoComplete}
      >
        <option value="">{spec.placeholder ?? `เลือก${spec.label}`}</option>
        {spec.options?.map((o) => (
          <option key={o} value={o} className="text-stone-900">
            {o}
          </option>
        ))}
      </select>
    );
  } else {
    const kind = spec.kind ?? "text";
    control = (
      <input
        {...common}
        type={kind === "email" ? "email" : kind === "tel" ? "tel" : "text"}
        inputMode={kind === "tel" || kind === "postal" ? "numeric" : kind === "email" ? "email" : undefined}
        maxLength={kind === "postal" ? 5 : kind === "tel" ? 12 : 200}
        autoComplete={spec.autoComplete}
        placeholder={spec.placeholder}
        value={value}
        onChange={(e) => onChange(kind === "tel" || kind === "postal" ? e.target.value.replace(/[^\d-]/g, "") : e.target.value)}
        className={`field ${kind === "tel" || kind === "postal" ? "tabular-nums" : ""}`}
      />
    );
  }

  return (
    <div className={spec.wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-2 flex items-baseline gap-2 text-sm font-medium text-stone-600">
        {spec.label}
        {spec.optional && <span className="text-xs font-normal text-stone-400">ไม่บังคับ</span>}
      </label>
      {control}
      {error && (
        <p id={describedBy} className="mt-2 text-sm text-ci-orange-700">
          {error}
        </p>
      )}
    </div>
  );
}

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

/**
 * Day / month / Buddhist-era year as three native selects: easier on a phone than a calendar
 * and the way Thai forms ask for a birth date. Value is "YYYY-MM-DD" (CE), or "" until complete.
 */
function ThaiDateField({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid: boolean }) {
  const [parts, setParts] = useState(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return m ? { y: m[1], m: String(Number(m[2])), d: String(Number(m[3])) } : { y: "", m: "", d: "" };
  });
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 16 }, (_, i) => thisYear - 9 - i); // ages 9–24
  const daysIn = parts.y && parts.m ? new Date(Number(parts.y), Number(parts.m), 0).getDate() : 31;

  const set = (key: "d" | "m" | "y", v: string) => {
    const next = { ...parts, [key]: v };
    const max = next.y && next.m ? new Date(Number(next.y), Number(next.m), 0).getDate() : 31;
    if (next.d && Number(next.d) > max) next.d = String(max);
    setParts(next);
    onChange(next.y && next.m && next.d ? `${next.y}-${next.m.padStart(2, "0")}-${next.d.padStart(2, "0")}` : "");
  };

  const cls = "field px-3";
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_6rem] gap-2" role="group" aria-label="วันเกิด">
      <select id={id} aria-label="วัน" aria-invalid={invalid || undefined} className={cls} value={parts.d} onChange={(e) => set("d", e.target.value)}>
        <option value="">วัน</option>
        {Array.from({ length: daysIn }, (_, i) => (
          <option key={i} value={String(i + 1)}>
            {i + 1}
          </option>
        ))}
      </select>
      <select aria-label="เดือน" aria-invalid={invalid || undefined} className={cls} value={parts.m} onChange={(e) => set("m", e.target.value)}>
        <option value="">เดือน</option>
        {THAI_MONTHS.map((name, i) => (
          <option key={name} value={String(i + 1)}>
            {name}
          </option>
        ))}
      </select>
      <select aria-label="ปี พ.ศ." aria-invalid={invalid || undefined} className={cls} value={parts.y} onChange={(e) => set("y", e.target.value)}>
        <option value="">ปี พ.ศ.</option>
        {years.map((y) => (
          <option key={y} value={String(y)}>
            {y + 543}
          </option>
        ))}
      </select>
    </div>
  );
}

export const thaiDate = (iso: string) =>
  new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
