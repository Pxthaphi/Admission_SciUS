"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Settings, Save, CalendarClock, FileText, Pencil, Plus, Trash2, ChevronDown } from "lucide-react";
import { DocumentList, Modal, PageHeader, PageLoader } from "@/components/admin/ui";
import { toast } from "sonner";
import { ExportButtons } from "@/components/shared/export-buttons";
import { StatusChangeModal } from "@/components/shared/status-change-modal";
import DatePicker, { registerLocale } from "react-datepicker";
import { th } from "date-fns/locale";
import { useIsViewer } from "@/hooks/use-is-viewer";
import { ENROLLMENT_DOC_LABELS, ENROLLMENT_DOC_TYPES, LEGACY_ENROLLMENT_DOC_TYPES, countEnrollmentDocs } from "@/lib/enrollment-docs";
import Swal from "sweetalert2";

registerLocale("th", th);

type EnrollmentRow = {
  id: number;
  studentId: number;
  examId: string;
  firstName: string;
  lastName: string;
  school: string;
  province: string;
  result: string;
  rank: number | null;
  confirmationStatus: string;
  documentReviewStatus: string;
  documentRemark: string | null;
  revisionDocTypes: string[];
  documents: { type: string; fileUrl: string }[];
};

const docTypeLabel = ENROLLMENT_DOC_LABELS;

/** Required types, plus any form a student uploaded before those moved to enrollment day. */
const docTypesOf = (docs: { type: string }[]) => [
  ...ENROLLMENT_DOC_TYPES,
  ...LEGACY_ENROLLMENT_DOC_TYPES.filter((t) => docs.some((d) => d.type === t)),
];

export default function EnrollmentPage() {
  const isViewer = useIsViewer();
  const [data, setData] = useState<EnrollmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [enrollStart, setEnrollStart] = useState<Date | null>(null);
  const [enrollPrimaryEnd, setEnrollPrimaryEnd] = useState<Date | null>(null);
  const [enrollReserveEnd, setEnrollReserveEnd] = useState<Date | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [modalRow, setModalRow] = useState<EnrollmentRow | null>(null);
  const [statusRow, setStatusRow] = useState<EnrollmentRow | null>(null);
  const [revisionDocs, setRevisionDocs] = useState<string[]>([]);

  // Reserve rounds
  type ReserveRound = { id: number; roundNo: number; rankFrom: number; rankTo: number; deadline: string; };
  const [reserveRounds, setReserveRounds] = useState<ReserveRound[]>([]);
  const [showReserveRounds, setShowReserveRounds] = useState(false);
  const [newRankFrom, setNewRankFrom] = useState("");
  const [newRankTo, setNewRankTo] = useState("");
  const [newDeadline, setNewDeadline] = useState<Date | null>(null);
  const [creatingRound, setCreatingRound] = useState(false);
  const [totalSeats, setTotalSeats] = useState("");
  const [savingTotalSeats, setSavingTotalSeats] = useState(false);

  const fetchData = () => {
    setLoading(true);
    fetch(withBasePath("/api/admin/enrollment")).then((r) => r.json()).then(setData).finally(() => setLoading(false));
  };

  const fetchSettings = () => {
    fetch(withBasePath("/api/admin/settings")).then((r) => r.json()).then((s) => {
      setEnrollStart(s.enrollment_start ? new Date(s.enrollment_start) : null);
      setEnrollPrimaryEnd(s.enrollment_primary_end ? new Date(s.enrollment_primary_end) : null);
      setEnrollReserveEnd(s.enrollment_reserve_end ? new Date(s.enrollment_reserve_end) : null);
      setTotalSeats(s.total_seats || "");
    });
  };

  const fetchReserveRounds = () => {
    fetch(withBasePath("/api/admin/enrollment/reserve-rounds")).then((r) => r.json()).then(setReserveRounds);
  };

  useEffect(() => { fetchData(); fetchSettings(); fetchReserveRounds(); }, []);

  const handleStatusSave = async (status: string, remark: string) => {
    if (!statusRow) return;
    const res = await fetch(withBasePath(`/api/admin/enrollment/${statusRow.id}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentReviewStatus: status,
        remark,
        revisionDocTypes: status === "REVISION" ? revisionDocs : [],
      }),
    });
    if (res.ok) {
      toast.success("บันทึกสถานะเอกสารสำเร็จ");
      setStatusRow(null);
      setRevisionDocs([]);
      fetchData();
    } else {
      const err = await res.json().catch(() => null);
      toast.error(err?.error || "บันทึกไม่สำเร็จ");
    }
  };

  const handleSaveSettings = async () => {
    if (!enrollStart || !enrollPrimaryEnd || !enrollReserveEnd) { toast.error("กรุณากรอกวันที่ให้ครบทั้ง 3 ช่อง"); return; }
    if (enrollStart >= enrollPrimaryEnd) { toast.error("วันเริ่มต้นต้องก่อนวันสิ้นสุดตัวจริง"); return; }
    if (enrollPrimaryEnd >= enrollReserveEnd) { toast.error("วันสิ้นสุดตัวจริงต้องก่อนวันสิ้นสุดตัวสำรอง"); return; }
    setSavingSettings(true);
    const res = await fetch(withBasePath("/api/admin/settings"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enrollment_start: enrollStart.toISOString(),
        enrollment_primary_end: enrollPrimaryEnd.toISOString(),
        enrollment_reserve_end: enrollReserveEnd.toISOString(),
      }),
    });
    if (res.ok) { toast.success("บันทึกช่วงเวลาสำเร็จ"); setShowSettings(false); }
    else toast.error("บันทึกไม่สำเร็จ");
    setSavingSettings(false);
  };

  const handleSaveTotalSeats = async () => {
    if (!totalSeats || parseInt(totalSeats) <= 0) { toast.error("กรุณากรอกจำนวนที่นั่งที่ถูกต้อง"); return; }
    setSavingTotalSeats(true);
    const res = await fetch(withBasePath("/api/admin/settings"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ total_seats: totalSeats }),
    });
    if (res.ok) toast.success("บันทึกจำนวนที่นั่งสำเร็จ");
    else toast.error("บันทึกไม่สำเร็จ");
    setSavingTotalSeats(false);
  };

  const handleCreateRound = async () => {
    if (!newRankFrom || !newRankTo || !newDeadline) { toast.error("กรุณากรอกข้อมูลให้ครบ"); return; }
    if (parseInt(newRankFrom) > parseInt(newRankTo)) { toast.error("ลำดับเริ่มต้นต้องน้อยกว่าหรือเท่ากับลำดับสิ้นสุด"); return; }
    setCreatingRound(true);
    const res = await fetch(withBasePath("/api/admin/enrollment/reserve-rounds"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rankFrom: parseInt(newRankFrom), rankTo: parseInt(newRankTo), deadline: newDeadline.toISOString() }),
    });
    if (res.ok) {
      toast.success("สร้างรอบเรียกสำรองสำเร็จ");
      setNewRankFrom(""); setNewRankTo(""); setNewDeadline(null);
      fetchReserveRounds(); fetchData();
    } else {
      const err = await res.json().catch(() => null);
      toast.error(err?.error || "สร้างไม่สำเร็จ");
    }
    setCreatingRound(false);
  };

  const handleDeleteRound = async (id: number) => {
    const result = await Swal.fire({
      title: "ลบรอบเรียกสำรอง?",
      text: "การลบจะไม่กระทบสถานะที่ยืนยัน/สละสิทธิ์ไปแล้ว",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d8441a",
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "ลบ",
    });
    if (result.isConfirmed) {
      const res = await fetch(withBasePath(`/api/admin/enrollment/reserve-rounds/${id}`), { method: "DELETE" });
      if (res.ok) { toast.success("ลบสำเร็จ"); fetchReserveRounds(); }
      else toast.error("ลบไม่สำเร็จ");
    }
  };

  const columns: ColumnDef<EnrollmentRow>[] = [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ" },
    { header: "ชื่อ-สกุล", cell: ({ row }) => `${row.original.firstName} ${row.original.lastName}` },
    { accessorKey: "school", header: "โรงเรียน" },
    { header: "ผลสอบ", cell: ({ row }) => <StatusBadge status={row.original.result} /> },
    { accessorKey: "rank", header: "ลำดับ", cell: ({ row }) => <span className="tabular-nums">{row.original.rank ?? "-"}</span> },
    {
      header: "ยืนยันสิทธิ์",
      cell: ({ row }) =>
        row.original.confirmationStatus === "PENDING" ? (
          <StatusBadge label="รอยืนยัน" variant="pending" />
        ) : (
          <StatusBadge status={row.original.confirmationStatus} />
        ),
    },
    {
      header: "เอกสาร",
      cell: ({ row }) => {
        const docCount = countEnrollmentDocs(row.original.documents.map((d) => d.type));
        return (
          <button type="button" onClick={() => setModalRow(row.original)} className="btn btn-sm">
            <FileText />
            ดูเอกสาร
            <span className="tabular-nums text-stone-400">{docCount}/{ENROLLMENT_DOC_TYPES.length}</span>
          </button>
        );
      },
    },
    {
      header: "สถานะเอกสาร",
      cell: ({ row }) => {
        const r = row.original;
        const isConfirmed = r.confirmationStatus === "CONFIRMED" || r.confirmationStatus === "WAIVED";
        const requiredDocs = ENROLLMENT_DOC_TYPES.length;
        const sentDocs = countEnrollmentDocs(r.documents.map((d) => d.type));
        const docsComplete = sentDocs >= requiredDocs;

        if (!isConfirmed) {
          return <StatusBadge label="รอยืนยันสิทธิ์" variant="muted" />;
        }
        if (!docsComplete) {
          return <StatusBadge label={`รอยื่นเอกสาร ${sentDocs}/${requiredDocs}`} variant="muted" />;
        }

        return (
          <button
            type="button"
            onClick={() => {
              setStatusRow(r);
              setRevisionDocs(r.revisionDocTypes || []);
            }}
            className="group inline-flex items-center gap-2 rounded-full disabled:cursor-default"
            disabled={isViewer}
            aria-label="เปลี่ยนสถานะเอกสาร"
          >
            <StatusBadge status={r.documentReviewStatus} />
            {!isViewer && <Pencil className="h-4 w-4 text-stone-400 transition-colors group-hover:text-stone-900" />}
          </button>
        );
      },
    },
  ];

  if (loading) return <PageLoader />;

  const fmtDate = (d: Date | string) =>
    new Date(d).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const now = new Date();
  const phaseState = (open: Date | null, close: Date | null) =>
    !close ? null : open && now >= open && now <= close ? "open" : now > close ? "closed" : "upcoming";
  const periods = [
    { label: "เริ่มยืนยันสิทธิ์", date: enrollStart, state: null },
    { label: "สิ้นสุดตัวจริง", date: enrollPrimaryEnd, state: phaseState(enrollStart, enrollPrimaryEnd) },
    { label: "สิ้นสุดตัวสำรอง", date: enrollReserveEnd, state: phaseState(enrollPrimaryEnd, enrollReserveEnd) },
  ];

  const primary = data.filter((d) => d.result === "PASSED_PRIMARY");
  const reserve = data.filter((d) => d.result === "PASSED_RESERVE");
  const count = (rows: EnrollmentRow[], status: string) => rows.filter((r) => r.confirmationStatus === status).length;
  const confirmedTotal = data.filter((d) => d.confirmationStatus === "CONFIRMED").length;
  const seats = parseInt(totalSeats) || 0;

  const datePickerProps = {
    locale: "th",
    dateFormat: "dd/MM/yyyy HH:mm",
    showTimeSelect: true,
    timeFormat: "HH:mm",
    timeIntervals: 15,
    timeCaption: "เวลา",
    showYearDropdown: true,
    showMonthDropdown: true,
    dropdownMode: "select" as const,
    className: "field field-sm",
    wrapperClassName: "w-full",
    isClearable: true,
  };

  return (
    <div>
      <PageHeader
        title="รายงานตัวและมอบตัว"
        description="แสดงเฉพาะนักเรียนที่ผ่านการสอบคัดเลือกแล้ว"
        actions={
          <>
            <ExportButtons page="enrollment" />
            {!isViewer && (
              <button type="button" onClick={() => setShowSettings(true)} className="btn btn-dark btn-sm">
                <Settings />
                ตั้งค่าช่วงเวลา
              </button>
            )}
          </>
        }
      />

      {/* Period timeline */}
      <section className="panel mb-4 p-4" aria-label="ช่วงเวลายืนยันสิทธิ์">
        <div className="mb-4 flex items-center gap-2 text-stone-500">
          <CalendarClock className="h-4 w-4" aria-hidden />
          <span className="text-sm">ช่วงเวลายืนยันสิทธิ์</span>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {periods.map((p) => (
            <li key={p.label} className="rounded-2xl bg-stone-50 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-stone-500">{p.label}</span>
                {p.state === "open" && <span className="badge badge-success">เปิดอยู่</span>}
                {p.state === "closed" && <span className="badge badge-muted">ปิดแล้ว</span>}
              </div>
              <p className={`mt-1 font-bold ${p.date ? "text-stone-900" : "text-stone-300"}`}>{p.date ? fmtDate(p.date) : "ยังไม่ได้กำหนด"}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Summary */}
      <section className="mb-4 grid gap-4 md:grid-cols-2">
        {[
          { label: "ตัวจริง", rows: primary },
          { label: "ตัวสำรอง", rows: reserve },
        ].map((s) => (
          <div key={s.label} className="panel p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-bold text-stone-900">{s.label}</h2>
              <span className="text-sm text-stone-400">{s.rows.length} คน</span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: "ยืนยันสิทธิ์", value: count(s.rows, "CONFIRMED"), badge: "badge badge-success" },
                { label: "สละสิทธิ์", value: count(s.rows, "WAIVED"), badge: "badge badge-danger" },
                { label: "รอยืนยัน", value: count(s.rows, "PENDING"), badge: "badge" },
              ].map((c) => (
                <div key={c.label} className="rounded-2xl bg-stone-50 px-3 py-3">
                  <dt className={c.badge}>{c.label}</dt>
                  <dd className="mt-2 text-xl font-bold tabular-nums text-stone-900">{c.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </section>

      {/* Seats & reserve call rounds */}
      {!isViewer && (
        <section className="panel mb-4 p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">จัดการเรียกตัวสำรอง</h2>
              {seats > 0 && (
                <div className="mt-2 flex items-center gap-3">
                  <span className="h-2 w-40 overflow-hidden rounded-full bg-stone-100" role="img" aria-label={`ยืนยันแล้ว ${confirmedTotal} จาก ${seats} ที่นั่ง`}>
                    <span className="block h-full rounded-full bg-stone-800" style={{ width: `${Math.min(100, (confirmedTotal / seats) * 100)}%` }} />
                  </span>
                  <span className="text-sm text-stone-500">
                    ยืนยันแล้ว <b className="tabular-nums text-stone-900">{confirmedTotal}</b>/{seats} ที่นั่ง
                  </span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="total-seats" className="text-sm text-stone-600">จำนวนที่นั่งทั้งหมด</label>
              <input
                id="total-seats"
                type="number"
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
                className="field field-xs w-24 text-center tabular-nums"
                placeholder="30"
                min={1}
              />
              <button type="button" onClick={handleSaveTotalSeats} disabled={savingTotalSeats} className="btn btn-sm">
                <Save />
                {savingTotalSeats ? "กำลังบันทึก..." : "บันทึก"}
              </button>
              <button
                type="button"
                onClick={() => setShowReserveRounds(!showReserveRounds)}
                aria-expanded={showReserveRounds}
                className="btn btn-sm"
              >
                รอบเรียกสำรอง ({reserveRounds.length})
                <ChevronDown className={`transition-transform ${showReserveRounds ? "rotate-180" : ""}`} />
              </button>
            </div>
          </div>

          {showReserveRounds && (
            <div className="mt-4 space-y-3 border-t border-stone-100 pt-4">
              {reserveRounds.map((round) => {
                const isExpired = new Date() > new Date(round.deadline);
                const reserveInRange = data.filter((d) => d.result === "PASSED_RESERVE" && d.rank !== null && d.rank >= round.rankFrom && d.rank <= round.rankTo);
                return (
                  <div key={round.id} className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4 sm:flex-row sm:items-center">
                    <div className="flex-1">
                      <p className="flex items-center gap-2 font-bold text-stone-900">
                        รอบที่ {round.roundNo} · ลำดับ {round.rankFrom}–{round.rankTo}
                        {isExpired ? <span className="badge badge-muted">หมดเวลา</span> : <span className="badge badge-success">กำลังเปิด</span>}
                      </p>
                      <p className="text-sm text-stone-500">ยืนยันภายใน {fmtDate(round.deadline)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge badge-success">ยืนยัน {count(reserveInRange, "CONFIRMED")}</span>
                      <span className="badge badge-danger">สละสิทธิ์ {count(reserveInRange, "WAIVED")}</span>
                      <span className="badge">รอ {count(reserveInRange, "PENDING")}</span>
                      <button type="button" onClick={() => handleDeleteRound(round.id)} className="icon-btn icon-btn-danger" aria-label={`ลบรอบที่ ${round.roundNo}`}>
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 p-4">
                <p className="mb-3 font-bold text-stone-900">เรียกตัวสำรองรอบใหม่</p>
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.5fr_auto] sm:items-end">
                  <div>
                    <label htmlFor="rank-from" className="field-label">ลำดับเริ่มต้น</label>
                    <input id="rank-from" type="number" value={newRankFrom} onChange={(e) => setNewRankFrom(e.target.value)} className="field field-sm" placeholder="1" min={1} />
                  </div>
                  <div>
                    <label htmlFor="rank-to" className="field-label">ลำดับสิ้นสุด</label>
                    <input id="rank-to" type="number" value={newRankTo} onChange={(e) => setNewRankTo(e.target.value)} className="field field-sm" placeholder="5" min={1} />
                  </div>
                  <div>
                    <label className="field-label">ยืนยันภายใน</label>
                    <DatePicker {...datePickerProps} selected={newDeadline} onChange={(date: Date | null) => setNewDeadline(date)} placeholderText="เลือก deadline" />
                  </div>
                  <button type="button" onClick={handleCreateRound} disabled={creatingRound} className="btn btn-dark btn-sm h-10">
                    <Plus />
                    {creatingRound ? "กำลังสร้าง..." : "เรียกตัวสำรอง"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <DataTable columns={columns} data={data} searchPlaceholder="ค้นหาเลขประจำตัวสอบ, ชื่อ, โรงเรียน..." />

      {/* Period settings */}
      {showSettings && (
        <Modal
          title="กำหนดช่วงเวลายืนยันสิทธิ์"
          onClose={() => setShowSettings(false)}
          size="lg"
          footer={
            <>
              <button type="button" onClick={() => setShowSettings(false)} className="btn flex-1">ยกเลิก</button>
              <button type="button" onClick={handleSaveSettings} disabled={savingSettings} className="btn btn-dark flex-1">
                {savingSettings ? "กำลังบันทึก..." : "บันทึก"}
              </button>
            </>
          }
        >
          <p className="mb-4 text-sm text-stone-500">
            ตัวจริงยืนยันได้ตั้งแต่วันเริ่มต้นถึง deadline ตัวจริง ตัวสำรองยืนยันได้หลัง deadline ตัวจริงถึง deadline ตัวสำรอง
            หากไม่ยืนยันภายในกำหนดจะถูกสละสิทธิ์อัตโนมัติ
          </p>
          <div className="space-y-4">
            <div>
              <label className="field-label">วันเริ่มต้น</label>
              <DatePicker {...datePickerProps} selected={enrollStart} onChange={(date: Date | null) => setEnrollStart(date)} placeholderText="เลือกวันเริ่มต้น" />
            </div>
            <div>
              <label className="field-label">สิ้นสุดตัวจริง</label>
              <DatePicker {...datePickerProps} selected={enrollPrimaryEnd} onChange={(date: Date | null) => setEnrollPrimaryEnd(date)} placeholderText="เลือก deadline ตัวจริง" minDate={enrollStart || undefined} />
            </div>
            <div>
              <label className="field-label">สิ้นสุดตัวสำรอง</label>
              <DatePicker {...datePickerProps} selected={enrollReserveEnd} onChange={(date: Date | null) => setEnrollReserveEnd(date)} placeholderText="เลือก deadline ตัวสำรอง" minDate={enrollPrimaryEnd || undefined} />
            </div>
          </div>
        </Modal>
      )}

      {/* Document Modal */}
      {modalRow && (
        <Modal
          title="เอกสารรายงานตัว"
          subtitle={`${modalRow.firstName} ${modalRow.lastName} · ${modalRow.examId}`}
          onClose={() => setModalRow(null)}
          size="md"
        >
          <DocumentList docs={modalRow.documents} types={docTypesOf(modalRow.documents)} labels={docTypeLabel} />
        </Modal>
      )}

      {/* Status Change Modal for Document Review */}
      {statusRow && (
        <StatusChangeModal
          title="เปลี่ยนสถานะเอกสารรายงานตัว"
          subtitle={`${statusRow.firstName} ${statusRow.lastName} · ${statusRow.examId}`}
          currentStatus={statusRow.documentReviewStatus}
          options={[
            { value: "PENDING", label: "รอตรวจสอบ", color: "bg-stone-400" },
            { value: "REVISION", label: "ต้องแก้ไข", color: "bg-ci-yellow-500" },
            { value: "APPROVED", label: "อนุมัติ", color: "bg-ci-green-500" },
          ]}
          requireRemark={["REVISION"]}
          revisionDocTypes={revisionDocs}
          onRevisionDocTypesChange={setRevisionDocs}
          docTypeOptions={docTypesOf(statusRow.documents).map((t) => ({ value: t, label: docTypeLabel[t] }))}
          onSave={handleStatusSave}
          onClose={() => { setStatusRow(null); setRevisionDocs([]); }}
        />
      )}
    </div>
  );
}
