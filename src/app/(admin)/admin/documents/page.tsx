"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { CheckCircle, Check, Eye, ScanSearch, X } from "lucide-react";
import { PageHeader, PageLoader, Remark, StatusFilter } from "@/components/admin/ui";
import { DocumentReviewModal, type ReviewResult, type ReviewRow } from "@/components/admin/document-review-modal";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { useIsViewer } from "@/hooks/use-is-viewer";
import { ROUND2_DOC_LABELS } from "@/lib/round2";

type DocRow = ReviewRow & { studentId: number; docTypes: string[]; complete: boolean };

const docTypeLabel: Record<string, string> = {
  ...ROUND2_DOC_LABELS,
  FEE_PAYMENT: "สลิปชำระเงิน",
  FEE_EXEMPT: "หนังสือขอยกเว้น",
};

/** Fallback for rows without their own list (not expected from the API). */
const allDocTypes = ["FEE_PAYMENT"] as const;

/** Waiting for staff: choice made, files uploaded, not reviewed yet. */
const isTodo = (r: DocRow) => r.status === "PENDING" && r.complete;

/** Table filter, matching what the status column shows. */
const statusFilters: { value: string; label: string; match: (r: DocRow) => boolean }[] = [
  { value: "todo", label: "รอตรวจสอบ", match: isTodo },
  { value: "incomplete", label: "รอนักเรียนอัปโหลด", match: (r) => r.status === "PENDING" && !r.complete },
  { value: "revision", label: "แก้ไข", match: (r) => r.status === "REVISION" },
  { value: "approved", label: "ผ่าน", match: (r) => r.status === "APPROVED" },
];

/** Confirm / give up, then pay / exemption, as a short label for the table. */
function ChoiceCell({ row }: { row: DocRow }) {
  if (row.intent === "WAIVED") return <span className="inline-flex h-6 items-center rounded-full bg-ci-orange-50 px-2 text-xs font-bold text-ci-orange-700">สละสิทธิ์</span>;
  if (row.intent !== "CONFIRMED") return <span className="text-sm text-stone-400">ยังไม่เลือก</span>;
  return (
    <span className="flex flex-col text-sm leading-tight">
      <span className="font-bold text-ci-green-700">ยืนยันสิทธิ์</span>
      <span className="text-xs text-stone-500">{row.feeOption === "EXEMPT" ? "ขอยกเว้นค่าธรรมเนียม" : row.feeOption === "PAY" ? "ชำระค่าธรรมเนียม" : "ยังไม่เลือกค่าธรรมเนียม"}</span>
    </span>
  );
}

/** Per-file chips for the table: uploaded / passed / sent back. */
function DocChips({ row }: { row: DocRow }) {
  return (
    <div className="flex items-center gap-1">
      {row.docTypes.map((t) => {
        const has = row.documents.some((d) => d.type === t);
        const failed = row.status === "REVISION" && row.revisionDocTypes.includes(t);
        const passed = has && (row.status === "APPROVED" || (row.status === "REVISION" && !failed));
        const tone = !has
          ? "border border-dashed border-stone-300 text-stone-400"
          : failed
            ? "bg-ci-orange-50 text-ci-orange-700"
            : passed
              ? "bg-ci-green-50 text-ci-green-700"
              : "bg-stone-100 text-stone-600";
        return (
          <span key={t} className={`inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-bold ${tone}`} title={has ? undefined : "ยังไม่อัปโหลด"}>
            {failed ? <X className="h-3 w-3" strokeWidth={3} /> : passed ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
            {docTypeLabel[t]}
          </span>
        );
      })}
    </div>
  );
}

export default function DocumentsPage() {
  const isViewer = useIsViewer();
  const [data, setData] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  // The applicants in the open review, fixed when it opens: a saved result can move someone out
  // of the current filter, and the list must not shift under the reviewer.
  const [review, setReview] = useState<{ ids: number[]; start: number } | null>(null);

  const visible = useMemo(() => {
    const filter = statusFilters.find((f) => f.value === statusFilter);
    return filter ? data.filter(filter.match) : data;
  }, [data, statusFilter]);

  const reviewRows = useMemo(() => {
    const byId = new Map(data.map((r) => [r.id, r]));
    return review?.ids.flatMap((id) => byId.get(id) ?? []) ?? [];
  }, [data, review]);

  const openReview = (rows: DocRow[], start: number) => setReview({ ids: rows.map((r) => r.id), start });

  const fetchData = () => {
    setLoading(true);
    fetch(withBasePath("/api/admin/documents")).then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleReviewSave = async (row: ReviewRow, result: ReviewResult) => {
    const res = await fetch(withBasePath(`/api/admin/documents/${row.id}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
    });
    if (!res.ok) {
      toast.error("บันทึกไม่สำเร็จ");
      return false;
    }
    toast.success(`บันทึกผลตรวจของ ${row.firstName} แล้ว`);
    setData((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...result, remark: result.remark || null } : r)));
    return true;
  };

  const handleBatchApprove = async () => {
    const pendingRows = data.filter(isTodo);
    if (pendingRows.length === 0) { toast.info("ไม่มีรายการที่รอตรวจสอบ (ที่ส่งเอกสารครบแล้ว)"); return; }
    const result = await Swal.fire({
      title: "อนุมัติเอกสารทั้งหมด?",
      text: `จะอนุมัติ ${pendingRows.length} รายการที่รอตรวจสอบและส่งเอกสารครบแล้ว`,
      icon: "question",
      showCancelButton: true,
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "อนุมัติทั้งหมด",
    });
    if (!result.isConfirmed) return;
    let success = 0;
    for (const row of pendingRows) {
      const res = await fetch(withBasePath(`/api/admin/documents/${row.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APPROVED" }),
      });
      if (res.ok) success++;
    }
    toast.success(`อนุมัติสำเร็จ ${success}/${pendingRows.length} รายการ`);
    fetchData();
  };

  const columns: ColumnDef<DocRow>[] = [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ", cell: ({ row }) => <span className="tabular-nums">{row.original.examId}</span> },
    { header: "ชื่อ-สกุล", cell: ({ row }) => <span className="font-bold">{`${row.original.firstName} ${row.original.lastName}`}</span> },
    { accessorKey: "school", header: "โรงเรียน" },
    { header: "สิทธิ์ / ค่าธรรมเนียม", cell: ({ row }) => <ChoiceCell row={row.original} /> },
    { header: "เอกสาร", cell: ({ row }) => <DocChips row={row.original} /> },
    {
      header: "สถานะ",
      cell: ({ row }) => {
        if (!row.original.complete && row.original.status === "PENDING") {
          return <StatusBadge label="รอนักเรียนอัปโหลด" variant="muted" />;
        }
        return (
          <div className="flex items-center gap-2">
            <StatusBadge status={row.original.status} />
            <Remark text={row.original.remark} />
          </div>
        );
      },
    },
    {
      id: "actions", header: "",
      cell: ({ row }) => {
        const index = visible.findIndex((r) => r.id === row.original.id);
        const todo = isTodo(row.original);
        return (
          <div className="flex justify-end">
            <button type="button" onClick={() => openReview(visible, index)} className={`btn btn-sm ${todo && !isViewer ? "btn-dark" : ""}`}>
              {isViewer ? <Eye /> : <ScanSearch />}
              {isViewer ? "ดูเอกสาร" : todo ? "ตรวจ" : "จัดการ"}
            </button>
          </div>
        );
      },
    },
  ];

  if (loading) return <PageLoader />;

  const waiting = data.filter(isTodo).length;
  const firstTodo = data.findIndex(isTodo);

  return (
    <div>
      <PageHeader
        title="ตรวจสอบเอกสาร"
        description="ตรวจการยืนยันสิทธิ์ / สละสิทธิ์ และหลักฐานค่าธรรมเนียมสอบรอบสองของผู้สมัคร"
        actions={
          <>
            <ExportButtons page="documents" />
            {!isViewer && (
              <>
                <button type="button" onClick={handleBatchApprove} className="btn btn-sm btn-success">
                  <CheckCircle />
                  อนุมัติทั้งหมดที่รอ
                </button>
                <button type="button" onClick={() => openReview(data, firstTodo)} disabled={firstTodo < 0} className="btn btn-dark btn-sm">
                  <ScanSearch />
                  เริ่มตรวจ
                  {waiting > 0 && <span className="rounded-full bg-white/20 px-2 text-xs tabular-nums">{waiting}</span>}
                </button>
              </>
            )}
          </>
        }
      />
      <DataTable
        columns={columns}
        data={visible}
        searchPlaceholder="ค้นหาเลขประจำตัวสอบ, ชื่อ, โรงเรียน..."
        filterValue={statusFilter}
        toolbar={
          <StatusFilter
            value={statusFilter}
            onChange={setStatusFilter}
            total={data.length}
            options={statusFilters.map((f) => ({ ...f, count: data.filter(f.match).length }))}
          />
        }
      />

      {review && (
        <DocumentReviewModal
          rows={reviewRows}
          startIndex={review.start}
          docTypes={allDocTypes}
          labels={docTypeLabel}
          readOnly={isViewer}
          onSave={handleReviewSave}
          onClose={() => setReview(null)}
        />
      )}
    </div>
  );
}
