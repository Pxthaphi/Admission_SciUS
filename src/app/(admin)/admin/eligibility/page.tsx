"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusChangeModal } from "@/components/shared/status-change-modal";
import { CheckCircle, XCircle, Pencil } from "lucide-react";
import { PageHeader, PageLoader, Remark, StatusFilter } from "@/components/admin/ui";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { useIsViewer } from "@/hooks/use-is-viewer";

type EligibilityRow = {
  id: number;
  studentId: number;
  examId: string;
  firstName: string;
  lastName: string;
  school: string;
  province: string;
  status: string;
  remark: string | null;
};

const eligibilityStatusOptions = [
  { value: "PENDING", label: "รอตรวจสอบ", color: "bg-stone-400" },
  { value: "ELIGIBLE", label: "มีสิทธิ์สอบ", color: "bg-ci-green-500" },
  { value: "INELIGIBLE", label: "ไม่มีสิทธิ์สอบ", color: "bg-ci-orange-500" },
];

export default function EligibilityPage() {
  const isViewer = useIsViewer();
  const [data, setData] = useState<EligibilityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusModalRow, setStatusModalRow] = useState<EligibilityRow | null>(null);

  const [statusFilter, setStatusFilter] = useState("");

  const visible = useMemo(
    () => (statusFilter ? data.filter((r) => r.status === statusFilter) : data),
    [data, statusFilter],
  );

  /** After an update, reload with `keepTable` so the table stays mounted and keeps its page and search. */
  const fetchData = ({ keepTable = false } = {}) => {
    if (!keepTable) setLoading(true);
    fetch(withBasePath("/api/admin/eligibility")).then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleStatusSave = async (status: string, remark: string) => {
    if (!statusModalRow) return;
    const res = await fetch(withBasePath(`/api/admin/eligibility/${statusModalRow.id}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, remark }),
    });
    if (res.ok) {
      toast.success("บันทึกสำเร็จ");
      setData((prev) => prev.map((r) => (r.id === statusModalRow.id ? { ...r, status, remark } : r)));
      setStatusModalRow(null);
    } else {
      const err = await res.json();
      toast.error(err.error || "บันทึกไม่สำเร็จ");
    }
  };

  const handleBatchUpdate = async (newStatus: string) => {
    const pendingRows = data.filter((r) => r.status === "PENDING");
    if (pendingRows.length === 0) { toast.info("ไม่มีรายการที่รอตรวจสอบ"); return; }
    const label = newStatus === "ELIGIBLE" ? "มีสิทธิ์สอบ" : "ไม่มีสิทธิ์สอบ";
    const result = await Swal.fire({
      title: `อัปเดตทั้งหมด?`,
      text: `จะเปลี่ยนสถานะ ${pendingRows.length} รายการที่รอตรวจสอบเป็น "${label}"`,
      icon: "question",
      showCancelButton: true,
      ...(newStatus === "INELIGIBLE" && { confirmButtonColor: "#d8441a" }),
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "ยืนยัน",
    });
    if (!result.isConfirmed) return;
    let success = 0, failed = 0;
    for (const row of pendingRows) {
      const res = await fetch(withBasePath(`/api/admin/eligibility/${row.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) success++; else failed++;
    }
    if (failed > 0) toast.error(`ไม่สำเร็จ ${failed} รายการ (เอกสารยังไม่ผ่าน)`);
    if (success > 0) toast.success(`อัปเดตสำเร็จ ${success}/${pendingRows.length} รายการ`);
    fetchData({ keepTable: true });
  };

  const columns: ColumnDef<EligibilityRow>[] = [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ" },
    { header: "ชื่อ-สกุล", cell: ({ row }) => `${row.original.firstName} ${row.original.lastName}` },
    { accessorKey: "school", header: "โรงเรียน" },
    { accessorKey: "province", header: "จังหวัด" },
    {
      header: "สถานะ",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={row.original.status} />
          <Remark text={row.original.remark} />
        </div>
      ),
    },
    {
      id: "actions", header: "",
      cell: ({ row }) => {
        if (isViewer) return null;
        return (
          <button type="button" onClick={() => setStatusModalRow(row.original)} className="btn btn-sm">
            <Pencil />
            เปลี่ยนสถานะ
          </button>
        );
      },
    },
  ];

  if (loading) return <PageLoader />;

  return (
    <div>
      <PageHeader
        title="จัดการสิทธิ์สอบ"
        description="แสดงเฉพาะนักเรียนที่เอกสารผ่านการตรวจสอบแล้ว"
        actions={
          <>
            <ExportButtons page="eligibility" />
            {!isViewer && (
              <>
                <button type="button" onClick={() => handleBatchUpdate("INELIGIBLE")} className="btn btn-sm btn-danger">
                  <XCircle />
                  ไม่อนุมัติทั้งหมดที่รอ
                </button>
                <button type="button" onClick={() => handleBatchUpdate("ELIGIBLE")} className="btn btn-sm btn-success">
                  <CheckCircle />
                  อนุมัติทั้งหมดที่รอ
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
            options={eligibilityStatusOptions.map((o) => ({ ...o, count: data.filter((r) => r.status === o.value).length }))}
          />
        }
      />

      {statusModalRow && (
        <StatusChangeModal
          title="เปลี่ยนสถานะสิทธิ์สอบ"
          subtitle={`${statusModalRow.firstName} ${statusModalRow.lastName} (${statusModalRow.examId})`}
          currentStatus={statusModalRow.status}
          options={eligibilityStatusOptions}
          requireRemark={["INELIGIBLE"]}
          onSave={handleStatusSave}
          onClose={() => setStatusModalRow(null)}
        />
      )}
    </div>
  );
}
