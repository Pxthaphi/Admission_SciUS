"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

/** Copies a reference number, for typing it into a bank app by hand. */
export function CopyButton({ value, label, className }: { value: string; label: string; /** Replaces the default stone colours (e.g. on a coloured card). */ className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          toast.success(`คัดลอก${label}แล้ว`);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast.error("คัดลอกไม่ได้ กดค้างที่ตัวเลขเพื่อคัดลอกเอง");
        }
      }}
      aria-label={`คัดลอก${label}`}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 ${
        className ?? "bg-stone-100 text-stone-600 hover:bg-stone-200"
      }`}
    >
      {done ? <Check aria-hidden className={`h-4 w-4 ${className ? "" : "text-ci-green-700"}`} /> : <Copy aria-hidden className="h-4 w-4" />}
    </button>
  );
}
