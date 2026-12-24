"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Plus, Pencil, Trash2, FileUp } from "lucide-react";
import { Modal, PageHeader, PageLoader } from "@/components/admin/ui";
import { StatusBadge } from "@/components/shared/status-badge";
import { ImportModal } from "@/components/admin/import-modal";
import Select from "react-select";
import DatePicker, { registerLocale } from "react-datepicker";
import { th } from "date-fns/locale";
import { provinceOptions } from "@/lib/provinces";
import Swal from "sweetalert2";
import { toast } from "sonner";

registerLocale("th", th);

/** yyyy-mm-dd of the day picked, in local time (toISOString would shift it a day back in UTC+7). */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The stored yyyy-mm-dd as a local date for the picker. */
const fromYmd = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

type Student = {
  id: number;
  nationalId: string;
  examId: string | null;
  prefix: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  school: string | null;
  province: string | null;
  phone: string | null;
  email: string | null;
};

type Admin = {
  id: number;
  username: string;
  fullName: string;
  role: string;
};

const emptyStudent: Omit<Student, "id"> = {
  nationalId: "", examId: null, prefix: null, firstName: "", lastName: "",
  dateOfBirth: null, school: null, province: null, phone: null, email: null,
};

const emptyAdmin = { username: "", fullName: "", password: "", role: "ADMIN" };

export default function UsersPage() {
  const { data: session } = useSession();
  const isSuperAdmin = (session?.user as any)?.adminRole === "SUPER_ADMIN";
  const isViewer = (session?.user as any)?.adminRole === "VIEWER";
  const [tab, setTab] = useState<"student" | "admin">("student");
  const [students, setStudents] = useState<Student[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Student | Admin | null>(null);
  const [form, setForm] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  /** After an edit, reload with `keepTable` so the table stays mounted and keeps its page and search. */
  const fetchData = async ({ keepTable = false } = {}) => {
    if (!keepTable) setLoading(true);
    try {
      const res = await fetch(withBasePath(`/api/admin/users?type=${tab}`));
      const data = await res.json();
      if (tab === "student") setStudents(data);
      else setAdmins(data);
    } catch { toast.error("โหลดข้อมูลไม่สำเร็จ"); }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [tab]);

  const openCreate = () => {
    setEditingItem(null);
    setForm(tab === "student" ? { ...emptyStudent } : { ...emptyAdmin });
    setModalOpen(true);
  };

  const openEdit = (item: Student | Admin) => {
    setEditingItem(item);
    if (tab === "student") {
      const s = item as Student;
      setForm({
        nationalId: s.nationalId, examId: s.examId, prefix: s.prefix, firstName: s.firstName,
        lastName: s.lastName, dateOfBirth: s.dateOfBirth ? s.dateOfBirth.slice(0, 10) : null,
        school: s.school, province: s.province, phone: s.phone, email: s.email,
      });
    } else {
      const a = item as Admin;
      setForm({ username: a.username, fullName: a.fullName, password: "", role: a.role });
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = !!editingItem;
      const url = isEdit ? `/api/admin/users/${editingItem!.id}` : "/api/admin/users";
      const method = isEdit ? "PUT" : "POST";
      const body = { ...form, type: tab };
      const res = await fetch(withBasePath(url), { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        toast.success(isEdit ? "แก้ไขสำเร็จ" : "เพิ่มสำเร็จ");
        setModalOpen(false);
        fetchData({ keepTable: true });
      } else {
        const err = await res.json();
        toast.error(err.error || "ดำเนินการไม่สำเร็จ");
      }
    } catch { toast.error("เกิดข้อผิดพลาด"); }
    setSaving(false);
  };

  const handleDelete = async (id: number) => {
    const result = await Swal.fire({
      title: "ยืนยันการลบ?",
      text: "ข้อมูลจะถูกลบถาวร",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d8441a",
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "ลบ",
    });
    if (result.isConfirmed) {
      const res = await fetch(withBasePath(`/api/admin/users/${id}?type=${tab}`), { method: "DELETE" });
      if (res.ok) { toast.success("ลบข้อมูลสำเร็จ"); fetchData({ keepTable: true }); }
      else toast.error("ลบไม่สำเร็จ");
    }
  };

  const setField = (key: string, value: string | null) => setForm((p) => ({ ...p, [key]: value }));

  const studentColumns: ColumnDef<Student>[] = [
    { accessorKey: "examId", header: "เลขประจำตัวสอบ", cell: ({ row }) => <span className="tabular-nums">{row.original.examId || "-"}</span> },
    { accessorKey: "nationalId", header: "เลขบัตรประชาชน", cell: ({ row }) => <span className="tabular-nums text-stone-500">{row.original.nationalId}</span> },
    { header: "ชื่อ-สกุล", cell: ({ row }) => <span className="font-bold">{`${row.original.prefix || ""}${row.original.firstName} ${row.original.lastName}`}</span> },
    { accessorKey: "school", header: "โรงเรียน", cell: ({ row }) => row.original.school || "-" },
    { accessorKey: "province", header: "จังหวัด", cell: ({ row }) => row.original.province || "-" },
    ...(isSuperAdmin ? [{
      id: "actions", header: "จัดการ",
      cell: ({ row }: { row: { original: Student } }) => (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => openEdit(row.original)} className="icon-btn" aria-label="แก้ไข" title="แก้ไข"><Pencil /></button>
          <button type="button" onClick={() => handleDelete(row.original.id)} className="icon-btn icon-btn-danger" aria-label="ลบ" title="ลบ"><Trash2 /></button>
        </div>
      ),
    }] as ColumnDef<Student>[] : []),
  ];

  const adminColumns: ColumnDef<Admin>[] = [
    { accessorKey: "username", header: "ชื่อผู้ใช้", cell: ({ row }) => <span className="font-bold">{row.original.username}</span> },
    { accessorKey: "fullName", header: "ชื่อ-นามสกุล" },
    {
      accessorKey: "role",
      header: "บทบาท",
      cell: ({ row }) =>
        row.original.role === "SUPER_ADMIN" ? (
          <StatusBadge label="Super Admin" variant="info" />
        ) : row.original.role === "VIEWER" ? (
          <StatusBadge label="Viewer" variant="muted" />
        ) : (
          <StatusBadge label="Admin" variant="pending" />
        ),
    },
    ...(isSuperAdmin ? [{
      id: "actions", header: "จัดการ",
      cell: ({ row }: { row: { original: Admin } }) => (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => openEdit(row.original)} className="icon-btn" aria-label="แก้ไข" title="แก้ไข"><Pencil /></button>
          <button type="button" onClick={() => handleDelete(row.original.id)} className="icon-btn icon-btn-danger" aria-label="ลบ" title="ลบ"><Trash2 /></button>
        </div>
      ),
    }] as ColumnDef<Admin>[] : []),
  ];

  const inputClass = "field field-sm";
  const labelClass = "field-label";

  return (
    <div>
      <PageHeader
        title="จัดการผู้ใช้งาน"
        description="ข้อมูลผู้สมัครและบัญชีผู้ดูแลระบบ"
        actions={
          isSuperAdmin && (
            <>
              {tab === "student" && (
                <button type="button" onClick={() => setImportOpen(true)} className="btn btn-sm">
                  <FileUp />
                  นำเข้าจากไฟล์
                </button>
              )}
              <button type="button" onClick={openCreate} className="btn btn-dark btn-sm">
                <Plus />
                เพิ่ม{tab === "student" ? "นักเรียน" : "ผู้ดูแล"}
              </button>
            </>
          )
        }
      />

      {!isViewer && (
        <div role="tablist" aria-label="ประเภทผู้ใช้" className="segmented mb-4 w-full sm:w-80">
          {(["student", "admin"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="segmented-item">
              {t === "student" ? "นักเรียน" : "ผู้ดูแลระบบ"}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : tab === "student" ? (
        <DataTable columns={studentColumns} data={students} searchPlaceholder="ค้นหาชื่อ, เลขประจำตัวสอบ, โรงเรียน..." />
      ) : (
        <DataTable columns={adminColumns} data={admins} searchPlaceholder="ค้นหาชื่อผู้ใช้..." />
      )}

      {importOpen && (
        <ImportModal
          title="นำเข้านักเรียนจากไฟล์"
          endpoint={withBasePath("/api/admin/users/import")}
          hint={<>หนึ่งแถวต่อนักเรียนหนึ่งคน ต้องมี <b>เลขบัตรประชาชน ชื่อ นามสกุล</b> ถ้าเลขบัตรมีในระบบแล้วจะอัปเดตข้อมูลแทน</>}
          onClose={() => setImportOpen(false)}
          onImported={() => fetchData({ keepTable: true })}
        />
      )}

      {/* Modal */}
      {modalOpen && (
        <Modal
          title={`${editingItem ? "แก้ไข" : "เพิ่ม"}${tab === "student" ? "นักเรียน" : "ผู้ดูแลระบบ"}`}
          onClose={() => setModalOpen(false)}
          size="lg"
          footer={
            <>
              <button type="button" onClick={() => setModalOpen(false)} className="btn flex-1">ยกเลิก</button>
              <button type="submit" form="user-form" disabled={saving} className="btn btn-dark flex-1">
                {saving ? "กำลังบันทึก..." : "บันทึก"}
              </button>
            </>
          }
        >
            <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
              {tab === "student" ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><label className={labelClass}>เลขบัตรประชาชน *</label><input required maxLength={13} pattern="\d{13}" value={form.nationalId || ""} onChange={(e) => setField("nationalId", e.target.value)} className={inputClass} placeholder="เลขบัตรประชาชน 13 หลัก" /></div>
                    <div><label className={labelClass}>เลขประจำตัวสอบ</label><input value={form.examId || ""} onChange={(e) => setField("examId", e.target.value || null)} className={inputClass} placeholder="เลขประจำตัวสอบ" /></div>
                  </div>
                  <div>
                    <label className={labelClass}>คำนำหน้า *</label>
                    <select required value={form.prefix || ""} onChange={(e) => setField("prefix", e.target.value)} className={inputClass}>
                      <option value="">เลือกคำนำหน้า</option>
                      <option value="นาย">นาย</option>
                      <option value="นางสาว">นางสาว</option>
                      <option value="เด็กชาย">เด็กชาย</option>
                      <option value="เด็กหญิง">เด็กหญิง</option>
                    </select>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><label className={labelClass}>ชื่อ *</label><input required value={form.firstName || ""} onChange={(e) => setField("firstName", e.target.value)} className={inputClass} /></div>
                    <div><label className={labelClass}>นามสกุล *</label><input required value={form.lastName || ""} onChange={(e) => setField("lastName", e.target.value)} className={inputClass} /></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>วันเกิด</label>
                      <DatePicker
                        selected={form.dateOfBirth ? fromYmd(form.dateOfBirth) : null}
                        onChange={(date: Date | null) => setField("dateOfBirth", date ? ymd(date) : null)}
                        locale="th"
                        dateFormat="dd/MM/yyyy"
                        showYearDropdown
                        showMonthDropdown
                        dropdownMode="select"
                        yearDropdownItemNumber={30}
                        scrollableYearDropdown
                        placeholderText="เลือกวันเกิด"
                        className={inputClass}
                        wrapperClassName="w-full"
                        maxDate={new Date()}
                        isClearable
                      />
                    </div>
                    <div>
                      <label className={labelClass}>จังหวัด</label>
                      <Select
                        options={provinceOptions}
                        value={form.province ? { value: form.province, label: form.province } : null}
                        onChange={(opt) => setField("province", opt?.value || null)}
                        placeholder="ค้นหาจังหวัด..."
                        isClearable
                        isSearchable
                        noOptionsMessage={() => "ไม่พบจังหวัด"}
                        styles={{
                          control: (base, state) => ({
                            ...base,
                            borderColor: state.isFocused ? "#6e7bc6" : "#e7e5e4",
                            borderRadius: "0.875rem",
                            fontSize: "1rem",
                            minHeight: "2.75rem",
                            boxShadow: state.isFocused ? "0 0 0 4px rgb(28 25 23 / 0.06)" : "inset 0 1px 2px rgb(0 0 0 / 0.04)",
                            "&:hover": { borderColor: "#a8a29e" },
                          }),
                          placeholder: (base) => ({ ...base, color: "#a8a29e" }),
                          option: (base, state) => ({
                            ...base,
                            fontSize: "1rem",
                            backgroundColor: state.isSelected ? "#4452a4" : state.isFocused ? "#eef0fa" : "white",
                            color: state.isSelected ? "white" : "#1c1917",
                          }),
                          menu: (base) => ({ ...base, borderRadius: "1rem", overflow: "hidden", zIndex: 60, boxShadow: "0 16px 32px -12px rgb(28 25 23 / 0.25)" }),
                        }}
                      />
                    </div>
                  </div>
                  <div><label className={labelClass}>โรงเรียน</label><input value={form.school || ""} onChange={(e) => setField("school", e.target.value || null)} className={inputClass} /></div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><label className={labelClass}>โทรศัพท์</label><input value={form.phone || ""} onChange={(e) => setField("phone", e.target.value || null)} className={inputClass} /></div>
                    <div><label className={labelClass}>อีเมล</label><input type="email" value={form.email || ""} onChange={(e) => setField("email", e.target.value || null)} className={inputClass} /></div>
                  </div>
                </>
              ) : (
                <>
                  <div><label className={labelClass}>ชื่อผู้ใช้ *</label><input required value={form.username || ""} onChange={(e) => setField("username", e.target.value)} className={inputClass} /></div>
                  <div><label className={labelClass}>ชื่อ-นามสกุล *</label><input required value={form.fullName || ""} onChange={(e) => setField("fullName", e.target.value)} className={inputClass} /></div>
                  <div><label className={labelClass}>{editingItem ? "รหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)" : "รหัสผ่าน *"}</label><input type="password" required={!editingItem} value={form.password || ""} onChange={(e) => setField("password", e.target.value)} className={inputClass} /></div>
                  <div>
                    <label className={labelClass}>บทบาท</label>
                    <select value={form.role || "ADMIN"} onChange={(e) => setField("role", e.target.value)} className={inputClass}>
                      <option value="ADMIN">Admin</option>
                      <option value="SUPER_ADMIN">Super Admin</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  </div>
                </>
              )}
            </form>
        </Modal>
      )}
    </div>
  );
}
