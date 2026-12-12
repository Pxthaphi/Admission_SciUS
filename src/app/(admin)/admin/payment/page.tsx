"use client";

import { useEffect, useState } from "react";
import DatePicker, { registerLocale } from "react-datepicker";
import { th } from "date-fns/locale";
import { toast } from "sonner";
import { CircleAlert, CircleCheck, Loader2, Save } from "lucide-react";
import { PageHeader, PageLoader } from "@/components/admin/ui";
import { useIsViewer } from "@/hooks/use-is-viewer";
import { DEFAULT_PAYMENT_PROGRAM, PAYMENT_SETTING_KEYS, defaultPaymentHeader, readPaymentSettings } from "@/lib/round2";

registerLocale("th", th);

type Form = {
  bankName: string;
  billerId: string;
  compCode: string;
  amount: string;
  academicYear: string;
  start: Date | null;
  end: Date | null;
  header: string;
  program: string;
};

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

/** The settings as the API stores them; also used to tell whether the form has unsaved edits. */
const toBody = (f: Form): Record<(typeof PAYMENT_SETTING_KEYS)[number], string> => ({
  payment_bank_name: f.bankName.trim(),
  payment_biller_id: f.billerId,
  payment_comp_code: f.compCode.trim(),
  payment_amount: f.amount,
  payment_academic_year: f.academicYear.trim(),
  payment_start: f.start?.toISOString() ?? "",
  payment_end: f.end?.toISOString() ?? "",
  payment_header: f.header.trim(),
  payment_program: f.program.trim(),
});

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="text-base font-bold text-stone-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/**
 * Bill-payment details printed on the students' payment slips for the round-2 exam fee. They
 * come from the project's agreement with its bank; the slip cannot be printed until the
 * Biller ID (15 digits) and the amount are set.
 */
export default function PaymentSettingsPage() {
  const isViewer = useIsViewer();
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((map: Record<string, string>) => {
        const p = readPaymentSettings(map);
        const f: Form = {
          bankName: p.bankName,
          billerId: p.billerId,
          compCode: p.compCode,
          amount: p.amount ? String(p.amount) : "",
          academicYear: p.academicYear,
          start: p.start ? new Date(p.start) : null,
          end: p.end ? new Date(p.end) : null,
          header: p.header.join("\n"),
          program: p.program,
        };
        setForm(f);
        setSaved(JSON.stringify(toBody(f)));
      })
      .catch(() => toast.error("โหลดการตั้งค่าไม่สำเร็จ"));
  }, []);

  const dirty = !!form && JSON.stringify(toBody(form)) !== saved;

  // Warn before leaving the page with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form || !dirty) return;
    if (form.billerId && form.billerId.length !== 15) return void toast.error("Biller ID ต้องเป็นตัวเลข 15 หลัก");
    if (form.amount && !(Number(form.amount) > 0)) return void toast.error("จำนวนเงินไม่ถูกต้อง");
    if (form.start && form.end && form.start >= form.end) return void toast.error("วันเริ่มต้องก่อนวันสิ้นสุด");
    setSaving(true);
    const body = toBody(form);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) return void toast.error((await res?.json().catch(() => null))?.error || "บันทึกไม่สำเร็จ");
    setSaved(JSON.stringify(body));
    toast.success("บันทึกการตั้งค่าการชำระเงินแล้ว");
  };

  if (!form) return <PageLoader />;

  const ready = form.billerId.length === 15 && Number(form.amount) > 0;

  return (
    <form onSubmit={save} className="pb-8">
      <PageHeader
        title="ตั้งค่าการชำระเงิน"
        description="ใบแจ้งชำระค่าธรรมเนียมสมัครสอบรอบสอง ที่นักเรียนพิมพ์ไปชำระที่ธนาคาร"
        actions={
          !isViewer && (
            <button type="submit" disabled={!dirty || saving} className="btn btn-dark btn-sm">
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "กำลังบันทึก..." : dirty ? "บันทึก" : "บันทึกแล้ว"}
            </button>
          )
        }
      />

      <div
        role="status"
        className={`mb-6 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${
          ready ? "bg-ci-green-50 text-ci-green-800" : "bg-ci-yellow-50 text-ci-yellow-900"
        }`}
      >
        {ready ? <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
        <span>
          {ready
            ? "พร้อมใช้งาน: นักเรียนที่เลือกชำระค่าธรรมเนียมพิมพ์ใบแจ้งชำระเงินได้"
            : "ยังไม่พร้อม: กรอก Biller ID และค่าธรรมเนียมก่อน ระหว่างนี้นักเรียนจะเห็นว่า “ยังไม่เปิดให้ชำระเงิน”"}
          {dirty && <b className="ml-1">(ยังไม่ได้บันทึก)</b>}
        </span>
      </div>

      <fieldset disabled={isViewer} className="space-y-5">
        <Section title="บัญชี Bill Payment" description="ใช้ข้อมูลตามสัญญา Bill Payment ที่โครงการทำกับธนาคาร">
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="pay-biller">Biller ID (15 หลัก)</label>
            <input
              id="pay-biller"
              className="field field-sm font-mono tabular-nums"
              inputMode="numeric"
              maxLength={15}
              value={form.billerId}
              onChange={(e) => set("billerId", e.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="เลขประจำตัวผู้เสียภาษี 13 หลัก + Suffix 2 หลัก"
              aria-invalid={form.billerId.length > 0 && form.billerId.length !== 15}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-bank">ธนาคาร (ไม่บังคับ)</label>
            <input id="pay-bank" className="field field-sm" value={form.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="เช่น ธนาคารกรุงไทย" />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-comp">COMP CODE (ไม่บังคับ)</label>
            <input id="pay-comp" className="field field-sm font-mono" value={form.compCode} onChange={(e) => set("compCode", e.target.value)} />
          </div>
        </Section>

        <Section title="ค่าธรรมเนียมและช่วงเวลาชำระ" description="เว้นวันเริ่ม / วันสิ้นสุดว่างไว้ ถ้าไม่ต้องการจำกัดช่วงเวลา">
          <div>
            <label className="field-label" htmlFor="pay-amount">ค่าธรรมเนียม (บาท)</label>
            <input
              id="pay-amount"
              className="field field-sm tabular-nums"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))}
              placeholder="เช่น 200"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-year">ปีการศึกษา</label>
            <input id="pay-year" className="field field-sm tabular-nums" inputMode="numeric" maxLength={4} value={form.academicYear} onChange={(e) => set("academicYear", e.target.value.replace(/\D/g, ""))} placeholder="เช่น 2570" />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-start">เริ่มชำระ</label>
            <DatePicker {...datePickerProps} id="pay-start" selected={form.start} onChange={(d: Date | null) => set("start", d)} placeholderText="ไม่กำหนด" />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-end">สิ้นสุดการชำระ</label>
            <DatePicker {...datePickerProps} id="pay-end" selected={form.end} onChange={(d: Date | null) => set("end", d)} placeholderText="ไม่กำหนด" minDate={form.start ?? undefined} />
          </div>
        </Section>

        <Section title="ข้อความบนใบแจ้งชำระ" description="เว้นว่างเพื่อใช้ข้อความเริ่มต้น (ที่แสดงจาง ๆ ในช่อง)">
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="pay-header">หัวเอกสาร (บรรทัดละหนึ่งข้อความ)</label>
            <textarea
              id="pay-header"
              rows={4}
              className="field field-sm h-auto py-2 leading-6"
              value={form.header}
              onChange={(e) => set("header", e.target.value)}
              placeholder={defaultPaymentHeader(form.academicYear).join("\n")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="pay-program">สมัครสอบเข้าโรงเรียน</label>
            <input id="pay-program" className="field field-sm" value={form.program} onChange={(e) => set("program", e.target.value)} placeholder={DEFAULT_PAYMENT_PROGRAM} />
          </div>
        </Section>
      </fieldset>
    </form>
  );
}
