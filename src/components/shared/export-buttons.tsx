"use client";

import { withBasePath } from "@/lib/base-path";
import { useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

type Props = {
  page: "documents" | "eligibility" | "results" | "enrollment" | "exam-rooms";
};

export function ExportButtons({ page }: Props) {
  const [exporting, setExporting] = useState<string | null>(null);

  const handleExport = async (format: "excel" | "pdf") => {
    setExporting(format);
    try {
      const res = await fetch(withBasePath(`/api/admin/export?page=${page}&format=${format}`));
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${page}-export.${format === "excel" ? "xlsx" : "pdf"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error("ส่งออกไฟล์ไม่สำเร็จ");
    }
    setExporting(null);
  };

  const items = [
    // File-type colour on a small chip: Excel green, PDF orange-red (CI colours)
    { format: "excel" as const, label: "Excel", icon: FileSpreadsheet, tone: "bg-ci-green-600 text-white" },
    { format: "pdf" as const, label: "PDF", icon: FileText, tone: "bg-ci-orange-500 text-white" },
  ];

  return (
    <div className="flex items-center gap-2">
      {items.map(({ format, label, icon: Icon, tone }) => (
        <button
          key={format}
          type="button"
          onClick={() => handleExport(format)}
          disabled={!!exporting}
          title={`ส่งออก ${label}`}
          className="btn btn-sm !pl-1"
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-full ${tone}`} aria-hidden>
            {exporting === format ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
          </span>
          {label}
        </button>
      ))}
    </div>
  );
}
