"use client";

import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Save, Trash2, Shuffle } from "lucide-react";
import { PageHeader, PageLoader } from "@/components/admin/ui";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { useIsViewer } from "@/hooks/use-is-viewer";

type RoomRow = {
  id: number;
  studentId: number;
  examId: string;
  firstName: string;
  lastName: string;
  school: string;
  province: string;
  roomNumber: string;
  seatNumber: string;
};

export default function ExamRoomsPage() {
  const isViewer = useIsViewer();
  const [data, setData] = useState<RoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [changes, setChanges] = useState<Record<number, { roomNumber?: string; seatNumber?: string }>>({});

  const fetchData = () => {
    setLoading(true);
    fetch("/api/admin/exam-rooms").then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async (id: number) => {
    const change = changes[id];
    if (!change) return;
    const row = data.find((r) => r.id === id);
    const res = await fetch(`/api/admin/exam-rooms/${row!.studentId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomNumber: change.roomNumber ?? row?.roomNumber ?? "",
        seatNumber: change.seatNumber ?? row?.seatNumber ?? "",
      }),
    });
    if (res.ok) {
      toast.success("บันทึกสำเร็จ");
      setData((prev) => prev.map((r) => r.id === id ? { ...r, ...change } : r));
      setChanges((prev) => { const n = { ...prev }; delete n[id]; return n; });
    } else toast.error("บันทึกไม่สำเร็จ");
  };

  const handleDelete = async (row: RoomRow) => {
    if (!row.roomNumber && !row.seatNumber) { toast.info("ยังไม่มีห้องสอบ"); return; }
    const result = await Swal.fire({
      title: "ลบห้องสอบ?",
      text: `ลบห้องสอบของ ${row.firstName} ${row.lastName}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "var(--danger)",
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "ลบ",
    });
    if (!result.isConfirmed) return;
    const res = await fetch(`/api/admin/exam-rooms/${row.studentId}`, { method: "DELETE" });
    if (res.ok) { toast.success("ลบสำเร็จ"); fetchData(); }
    else toast.error("ลบไม่สำเร็จ");
  };

  const handleAutoAssign = async () => {
    const unassigned = data.filter((r) => !r.roomNumber && !r.seatNumber);
    if (unassigned.length === 0) { toast.info("ทุกคนมีห้องสอบแล้ว"); return; }

    const { value: formValues } = await Swal.fire({
      title: "จัดห้องสอบอัตโนมัติ",
      html: `
 <div style="text-align:left;">
 <p style="margin-bottom:16px;">จะจัดห้องสอบให้ <b style="color:#1c1917">${unassigned.length} คน</b> ที่ยังไม่มีห้อง</p>
 <label class="field-label" for="swal-per-room">จำนวนคนต่อห้อง</label>
 <input id="swal-per-room" type="number" min="1" value="30" class="field field-sm" style="margin-bottom:12px;" />
 <label class="field-label" for="swal-start-room">เริ่มห้องที่</label>
 <input id="swal-start-room" type="number" min="1" value="1" class="field field-sm" />
 </div>
 `,
      showCancelButton: true,
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "จัดห้อง",
      preConfirm: () => ({
        perRoom: parseInt((document.getElementById("swal-per-room") as HTMLInputElement).value) || 30,
        startRoom: parseInt((document.getElementById("swal-start-room") as HTMLInputElement).value) || 1,
      }),
    });
    if (!formValues) return;

    let success = 0;
    for (let i = 0; i < unassigned.length; i++) {
      const roomNum = formValues.startRoom + Math.floor(i / formValues.perRoom);
      const seatNum = (i % formValues.perRoom) + 1;
      const res = await fetch(`/api/admin/exam-rooms/${unassigned[i].studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomNumber: String(roomNum), seatNumber: String(seatNum) }),
      });
      if (res.ok) success++;
    }
    toast.success(`จัดห้องสำเร็จ ${success}/${unassigned.length} คน`);
    fetchData();
  };

  const columns: ColumnDef<RoomRow>[] = [
    { accessorKey: "examId", header: "เลขผู้สอบ" },
    { header: "ชื่อ-สกุล", cell: ({ row }) => `${row.original.firstName} ${row.original.lastName}` },
    { accessorKey: "school", header: "โรงเรียน" },
    { accessorKey: "province", header: "จังหวัด" },
    {
      header: "ห้องสอบ",
      cell: ({ row }) => (
        <input
          value={changes[row.original.id]?.roomNumber ?? row.original.roomNumber}
          onChange={(e) => setChanges((p) => ({ ...p, [row.original.id]: { ...p[row.original.id], roomNumber: e.target.value } }))}
          className="field field-xs w-24 tabular-nums"
          placeholder="ห้อง"
          aria-label={`ห้องสอบของ ${row.original.firstName}`}
          readOnly={isViewer}
        />
      ),
    },
    {
      header: "เลขที่นั่ง",
      cell: ({ row }) => (
        <input
          value={changes[row.original.id]?.seatNumber ?? row.original.seatNumber}
          onChange={(e) => setChanges((p) => ({ ...p, [row.original.id]: { ...p[row.original.id], seatNumber: e.target.value } }))}
          className="field field-xs w-24 tabular-nums"
          placeholder="ที่นั่ง"
          aria-label={`เลขที่นั่งของ ${row.original.firstName}`}
          readOnly={isViewer}
        />
      ),
    },
    {
      id: "actions", header: "",
      cell: ({ row }) => {
        if (isViewer) return null;
        return (
          <div className="flex items-center gap-1">
            {changes[row.original.id] ? (
              <button type="button" onClick={() => handleSave(row.original.id)} className="btn btn-dark btn-sm">
                <Save />
                บันทึก
              </button>
            ) : (
              <button type="button" disabled className="icon-btn" aria-label="บันทึก (ยังไม่มีการเปลี่ยนแปลง)">
                <Save />
              </button>
            )}
            <button type="button" onClick={() => handleDelete(row.original)} className="icon-btn icon-btn-danger" aria-label="ลบห้องสอบ" title="ลบห้องสอบ">
              <Trash2 />
            </button>
          </div>
        );
      },
    },
  ];

  if (loading) return <PageLoader />;

  return (
    <div>
      <PageHeader
        title="จัดการห้องสอบ"
        description={`จัดห้องแล้ว ${data.filter((r) => r.roomNumber).length} จาก ${data.length} คน`}
        actions={
          <>
            <ExportButtons page="exam-rooms" />
            {!isViewer && (
              <button type="button" onClick={handleAutoAssign} className="btn btn-dark btn-sm">
                <Shuffle />
                จัดห้องอัตโนมัติ
              </button>
            )}
          </>
        }
      />
      <DataTable columns={columns} data={data} searchPlaceholder="ค้นหาเลขผู้สอบ, ชื่อ, โรงเรียน..." />
    </div>
  );
}
