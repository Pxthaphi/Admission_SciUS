"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight, Clock, User, ShieldAlert, Inbox } from "lucide-react";
import { PageHeader, PageLoader } from "@/components/admin/ui";
import { DashboardReady } from "@/components/shared/dashboard-ready";

type AuditLog = {
  id: number;
  userId: number;
  userRole: string;
  userName: string;
  action: string;
  targetTable: string;
  targetId: number;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
};

const actionLabels: Record<string, string> = {
  UPDATE_DOCUMENT_REVIEW: "เปลี่ยนสถานะเอกสาร",
  UPDATE_ELIGIBILITY: "เปลี่ยนสิทธิ์สอบ",
  UPDATE_EXAM_RESULT: "เปลี่ยนผลสอบ",
  UPDATE_ENROLLMENT: "เปลี่ยนสถานะรายงานตัว",
  CREATE_EXAM_ROOM: "สร้างห้องสอบ",
  UPDATE_EXAM_ROOM: "แก้ไขห้องสอบ",
  DELETE_EXAM_ROOM: "ลบห้องสอบ",
  UPDATE_STUDENT: "แก้ไขข้อมูลนักเรียน",
  UPDATE_ADMIN: "แก้ไขข้อมูลแอดมิน",
  DELETE_STUDENT: "ลบนักเรียน",
  DELETE_ADMIN: "ลบแอดมิน",
  UPDATE_SETTINGS: "เปลี่ยนการตั้งค่าระบบ",
  IMPORT_STUDENTS: "นำเข้านักเรียนจากไฟล์",
  IMPORT_EXAM_ROOMS: "นำเข้าห้องสอบจากไฟล์",
  UPDATE_PROFILE: "นักเรียนแก้ข้อมูลส่วนตัว",
  UPLOAD_DOCUMENT: "แนบเอกสาร",
  REPLACE_DOCUMENT: "แนบเอกสารใหม่แทนฉบับเดิม",
  DELETE_DOCUMENT: "ลบเอกสาร",
  UPDATE_ROUND2_CHOICE: "เลือกสิทธิ์สอบ / ค่าธรรมเนียม",
  RESTORE_PROFILE: "กู้ข้อมูลนักเรียนที่หาย",
};

const tableLabels: Record<string, string> = {
  Document: "การยื่นเอกสาร",
  DocumentReview: "ตรวจสอบเอกสาร",
  ExamEligibility: "สิทธิ์สอบ",
  ExamResult: "ผลสอบ",
  Enrollment: "รายงานตัว",
  ExamRoom: "ห้องสอบ",
  Student: "นักเรียน",
  Admin: "แอดมิน",
  SystemSetting: "ตั้งค่าระบบ",
};

/** Deletes read red, everything else neutral; the label carries the meaning. */
const actionBadge = (action: string) => (action.startsWith("DELETE_") ? "badge badge-danger" : action.startsWith("CREATE_") || action.startsWith("IMPORT_") ? "badge badge-success" : "badge");

function formatValue(val: Record<string, unknown> | null): string {
  if (!val) return "-";
  return Object.entries(val)
    // Keys starting with "_" hold detail kept for the record (e.g. every row of an import), not shown
    .filter(([k, v]) => v !== null && v !== undefined && !k.startsWith("_"))
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
    .join(", ");
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("th-TH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function AuditLogsPage() {
  const { data: session } = useSession();
  const isSuperAdmin = (session?.user as any)?.adminRole === "SUPER_ADMIN";
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterTable, setFilterTable] = useState("");
  const limit = 30;

  const fetchLogs = () => {
    if (!isSuperAdmin) { setLoading(false); return; }
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filterTable) params.set("table", filterTable);
    fetch(withBasePath(`/api/admin/audit-logs?${params}`))
      .then((r) => r.json())
      .then((res) => {
        setLogs(res.data || []);
        setTotal(res.total || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchLogs(); }, [page, filterTable, isSuperAdmin]);

  const totalPages = Math.ceil(total / limit);

    if (!isSuperAdmin) {
    return (
      <div className="panel mx-auto mt-10 flex max-w-md flex-col items-center px-6 py-12 text-center">
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <ShieldAlert className="h-6 w-6" aria-hidden />
        </span>
        <h2 className="text-base font-bold text-stone-900">ไม่มีสิทธิ์เข้าถึง</h2>
        <p className="mt-1 text-stone-500">เฉพาะ Super Admin เท่านั้นที่ดูประวัติการใช้งานได้</p>
      </div>
    );
  }

  return (
    <div>
      <DashboardReady />
      <PageHeader
        title="ประวัติการใช้งาน"
        description={`บันทึกการเปลี่ยนแปลงทั้งหมด ${total.toLocaleString("th-TH")} รายการ`}
        actions={
          <select
            value={filterTable}
            onChange={(e) => { setFilterTable(e.target.value); setPage(1); }}
            aria-label="กรองตามหมวด"
            className="field field-sm w-56"
          >
            <option value="">ทุกหมวด</option>
            {Object.entries(tableLabels).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        }
      />

      <div className="panel overflow-hidden">
        {loading ? (
          <PageLoader />
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400">
              <Inbox className="h-5 w-5" aria-hidden />
            </span>
            <span className="font-bold text-stone-700">ไม่พบประวัติการใช้งาน</span>
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {logs.map((log) => (
              <li key={log.id} className="flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-stone-50/70 sm:flex-row sm:items-start sm:gap-6">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={actionBadge(log.action)}>{actionLabels[log.action] || log.action}</span>
                    <span className="text-sm text-stone-400">
                      {tableLabels[log.targetTable] || log.targetTable}{log.targetId ? ` #${log.targetId}` : ""}
                    </span>
                  </div>
                  {(log.oldValue || log.newValue) && (
                    <div className="space-y-1 text-sm">
                      {log.oldValue && Object.keys(log.oldValue).length > 0 && (
                        <p className="text-stone-400">
                          <span className="mr-2 font-bold text-stone-500">เดิม</span>
                          <span className="line-through decoration-stone-300">{formatValue(log.oldValue)}</span>
                        </p>
                      )}
                      {log.newValue && Object.keys(log.newValue).length > 0 && (
                        <p className="text-stone-700">
                          <span className="mr-2 font-bold text-stone-900">ใหม่</span>
                          {formatValue(log.newValue)}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-4 text-sm text-stone-500 sm:flex-col sm:items-end sm:gap-1">
                  <span className="flex items-center gap-2"><User className="h-4 w-4" aria-hidden />{log.userName}</span>
                  <span className="flex items-center gap-2 tabular-nums"><Clock className="h-4 w-4" aria-hidden />{formatDate(log.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-1 border-t border-stone-100 px-4 py-3">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} aria-label="หน้าก่อนหน้า" className="icon-btn">
              <ChevronLeft />
            </button>
            <span className="min-w-20 text-center text-sm tabular-nums text-stone-600">หน้า {page} / {totalPages}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} aria-label="หน้าถัดไป" className="icon-btn">
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
