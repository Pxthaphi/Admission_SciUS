"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Save, Trash2, Shuffle, FileUp } from "lucide-react";
import { PageHeader, PageLoader } from "@/components/admin/ui";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { useIsViewer } from "@/hooks/use-is-viewer";
import { ImportModal } from "@/components/admin/import-modal";

type Change = { roomNumber?: string; seatNumber?: string };

/** Live page state the cells read through `table.options.meta`, so `columns` can stay stable. */
type RoomMeta = {
  changes: Record<number, Change>;
  setChange: (id: number, change: Change) => void;
  save: (id: number) => void;
  remove: (row: RoomRow) => void;
  isViewer: boolean;
};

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
  const [changes, setChanges] = useState<Record<number, Change>>({});
  const [importOpen, setImportOpen] = useState(false);

  const fetchData = () => {
    setLoading(true);
    fetch(withBasePath("/api/admin/exam-rooms")).then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleSave = async (id: number) => {
    const change = changes[id];
    if (!change) return;
    const row = data.find((r) => r.id === id);
    const res = await fetch(withBasePath(`/api/admin/exam-rooms/${row!.studentId}`), {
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
    const res = await fetch(withBasePath(`/api/admin/exam-rooms/${row.studentId}`), { method: "DELETE" });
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
      const res = await fetch(withBasePath(`/api/admin/exam-rooms/${unassigned[i].studentId}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomNumber: String(roomNum), seatNumber: String(seatNum) }),
      });
      if (res.ok) success++;
    }
    toast.success(`จัดห้องสำเร็จ ${success}/${unassigned.length} คน`);
    fetchData();
  };

  const meta: RoomMeta = {
    changes,
    setChange: (id, change) => setChanges((p) => ({ ...p, [id]: { ...p[id], ...change } })),
    save: handleSave,
    remove: handleDelete,
    isViewer,
  };

  // Stable across renders: if the cell functions changed identity on every keystroke, the inputs
  // would remount and lose focus after each character typed.
  const columns = useMemo<ColumnDef<RoomRow>[]>(() => [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ" },
    { id: "name", accessorFn: (r) => `${r.firstName} ${r.lastName}`, header: "ชื่อ-สกุล" },
    { accessorKey: "school", header: "โรงเรียน" },
    { accessorKey: "province", header: "จังหวัด" },
    {
      id: "roomNumber",
      accessorKey: "roomNumber",
      header: "ห้องสอบ",
      cell: ({ row, table }) => {
        const m = table.options.meta as RoomMeta;
        const r = row.original;
        return (
          <input
            value={m.changes[r.id]?.roomNumber ?? r.roomNumber}
            onChange={(e) => m.setChange(r.id, { roomNumber: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && m.changes[r.id] && m.save(r.id)}
            className="field field-xs w-24 tabular-nums"
            placeholder="ห้อง"
            aria-label={`ห้องสอบของ ${r.firstName}`}
            readOnly={m.isViewer}
          />
        );
      },
    },
    {
      id: "seatNumber",
      accessorKey: "seatNumber",
      header: "เลขที่นั่งสอบ",
      cell: ({ row, table }) => {
        const m = table.options.meta as RoomMeta;
        const r = row.original;
        return (
          <input
            value={m.changes[r.id]?.seatNumber ?? r.seatNumber}
            onChange={(e) => m.setChange(r.id, { seatNumber: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && m.changes[r.id] && m.save(r.id)}
            className="field field-xs w-24 tabular-nums"
            placeholder="ที่นั่ง"
            aria-label={`เลขที่นั่งสอบของ ${r.firstName}`}
            readOnly={m.isViewer}
          />
        );
      },
    },
    {
      id: "actions", header: "",
      cell: ({ row, table }) => {
        const m = table.options.meta as RoomMeta;
        if (m.isViewer) return null;
        return (
          <div className="flex items-center gap-1">
            {m.changes[row.original.id] ? (
              <button type="button" onClick={() => m.save(row.original.id)} className="btn btn-dark btn-sm">
                <Save />
                บันทึก
              </button>
            ) : (
              <button type="button" disabled className="icon-btn" aria-label="บันทึก (ยังไม่มีการเปลี่ยนแปลง)">
                <Save />
              </button>
            )}
            <button type="button" onClick={() => m.remove(row.original)} className="icon-btn icon-btn-danger" aria-label="ลบห้องสอบ" title="ลบห้องสอบ">
              <Trash2 />
            </button>
          </div>
        );
      },
    },
  ], []);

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
              <>
                <button type="button" onClick={() => setImportOpen(true)} className="btn btn-sm">
                  <FileUp />
                  นำเข้าจากไฟล์
                </button>
                <button type="button" onClick={handleAutoAssign} className="btn btn-dark btn-sm">
                  <Shuffle />
                  จัดห้องอัตโนมัติ
                </button>
              </>
            )}
          </>
        }
      />
      <DataTable columns={columns} data={data} meta={meta} searchPlaceholder="ค้นหาเลขประจำตัวสอบ, ชื่อ, โรงเรียน..." />
      {importOpen && (
        <ImportModal
          title="นำเข้าห้องสอบจากไฟล์"
          endpoint={withBasePath("/api/admin/exam-rooms/import")}
          createLabel="จัดห้องใหม่"
          hint={<>template มีรายชื่อผู้มีสิทธิ์สอบให้แล้ว กรอก <b>ห้องสอบ</b> และ <b>เลขที่นั่งสอบ</b> แล้วอัปโหลดกลับ</>}
          onClose={() => setImportOpen(false)}
          onImported={fetchData}
        />
      )}
    </div>
  );
}
