"use client";

import { Printer } from "lucide-react";
import { cn } from "@/lib/utils";

export function PrintButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ci-green-700 px-6 font-bold text-white transition-colors hover:bg-ci-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500",
        className,
      )}
    >
      <Printer aria-hidden className="h-5 w-5" />
      พิมพ์ / บันทึกเป็น PDF
    </button>
  );
}
