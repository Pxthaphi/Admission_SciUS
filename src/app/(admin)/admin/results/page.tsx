"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Pencil } from "lucide-react";
import { Modal, PageHeader, PageLoader, Remark } from "@/components/admin/ui";
import { StatusOptions } from "@/components/shared/status-change-modal";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { useIsViewer } from "@/hooks/use-is-viewer";

type ResultRow = {
  id: number;
  studentId: number;
  examId: string;
  firstName: string;
  lastName: string;
  school: string;
  province: string;
  result: string;
  rank: number | null;
  remark: string | null;
};

const resultStatusOptions = [
  { value: "PENDING", label: "รอประกาศผล", color: "bg-stone-400" },
  { value: "FAILED", label: "ไม่ผ่าน", color: "bg-ci-orange-500" },
  { value: "PASSED_PRIMARY", label: "ผ่าน (ตัวจริง)", color: "bg-ci-green-500" },
  { value: "PASSED_RESERVE", label: "ผ่าน (สำรอง)", color: "bg-ci-blue-500" },
];

type ResultModalProps = {
  row: ResultRow;
  onSave: (result: string, rank: number | null, remark: string) => void;
  onClose: () => void;
};

function ResultChangeModal({ row, onSave, onClose }: ResultModalProps) {
  const [selected, setSelected] = useState(row.result);
  const [rank, setRank] = useState<number | null>(row.rank);
  const [remark, setRemark] = useState("");
  const isPassed = selected === "PASSED_PRIMARY" || selected === "PASSED_RESERVE";
  const needsRemark = selected === "FAILED";

  return (
    <Modal
      title="เปลี่ยนผลสอบ"
      subtitle={`${row.firstName} ${row.lastName} · ${row.examId}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn flex-1">
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => onSave(selected, isPassed ? rank : null, remark)}
            disabled={selected === row.result || (needsRemark && !remark.trim())}
            className="btn btn-dark flex-1"
          >
            บันทึก
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <StatusOptions label="เลือกผลสอบ" options={resultStatusOptions} selected={selected} current={row.result} onSelect={setSelected} />

        {isPassed && (
          <div>
            <label htmlFor="result-rank" className="field-label">ลำดับที่</label>
            <input
              id="result-rank"
              type="number"
              min={1}
              max={999}
              value={rank ?? ""}
              onChange={(e) => setRank(e.target.value ? parseInt(e.target.value) : null)}
              placeholder="ระบุลำดับ"
              className="field field-sm"
            />
          </div>
        )}

        {(needsRemark || selected !== row.result) && (
          <div>
            <label htmlFor="result-remark" className="field-label">
              {needsRemark ? (
                <>
                  หมายเหตุ / เหตุผล <span className="text-ci-orange-500">*</span>
                </>
              ) : (
                "หมายเหตุ (ไม่บังคับ)"
              )}
            </label>
            <textarea
              id="result-remark"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={needsRemark ? "ระบุเหตุผล..." : "ระบุหมายเหตุเพิ่มเติม..."}
              rows={needsRemark ? 3 : 2}
              className="field"
            />
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function ResultsPage() {
  const isViewer = useIsViewer();
  const [data, setData] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusModalRow, setStatusModalRow] = useState<ResultRow | null>(null);

  const fetchData = () => {
    setLoading(true);
    fetch(withBasePath("/api/admin/results")).then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async (result: string, rank: number | null, remark: string) => {
    if (!statusModalRow) return;
    const res = await fetch(withBasePath(`/api/admin/results/${statusModalRow.id}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result, rank, remark }),
    });
    if (res.ok) {
      toast.success("บันทึกสำเร็จ");
      setData((prev) => prev.map((r) => (r.id === statusModalRow.id ? { ...r, result, rank, remark } : r)));
      setStatusModalRow(null);
    } else {
      const err = await res.json();
      toast.error(err.error || "บันทึกไม่สำเร็จ");
    }
  };

  const columns: ColumnDef<ResultRow>[] = [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ" },
    { header: "ชื่อ-สกุล", cell: ({ row }) => `${row.original.firstName} ${row.original.lastName}` },
    { accessorKey: "school", header: "โรงเรียน" },
    { accessorKey: "province", header: "จังหวัด" },
    {
      header: "ผลสอบ",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={row.original.result} />
          <Remark text={row.original.remark} />
        </div>
      ),
    },
    { accessorKey: "rank", header: "ลำดับ", cell: ({ row }) => row.original.rank ?? "-" },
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
        title="ผลการสอบคัดเลือก"
        description="แสดงเฉพาะนักเรียนที่มีสิทธิ์สอบแล้ว"
        actions={<ExportButtons page="results" />}
      />
      <DataTable columns={columns} data={data} searchPlaceholder="ค้นหาเลขประจำตัวสอบ, ชื่อ, โรงเรียน..." />

      {statusModalRow && (
        <ResultChangeModal
          row={statusModalRow}
          onSave={handleSave}
          onClose={() => setStatusModalRow(null)}
        />
      )}
    </div>
  );
}
