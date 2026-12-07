"use client";

import { useEffect, useState } from "react";
import DatePicker, { registerLocale } from "react-datepicker";
import { th } from "date-fns/locale";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/admin/ui";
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

/**
 * Bill-payment details printed on the students' payment slips. They come from the
 * project's agreement with its bank; the slip cannot be printed until the Biller ID
 * (15 digits) and the amount are set.
 */
export function PaymentSettingsModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((map: Record<string, string>) => {
        const p = readPaymentSettings(map);
        setForm({
          bankName: p.bankName,
          billerId: p.billerId,
          compCode: p.compCode,
          amount: p.amount ? String(p.amount) : "",
          academicYear: p.academicYear,
          start: p.start ? new Date(p.start) : null,
          end: p.end ? new Date(p.end) : null,
          header: p.header.join(String.fromCharCode(10)),
          program: p.program,
        });
      });
  }, []);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async () => {
    if (!form) return;
    if (form.billerId && form.billerId.length !== 15) return void toast.error("Biller ID ต้องเป็นตัวเลข 15 หลัก");
    if (form.amount && !(Number(form.amount) > 0)) return void toast.error("จำนวนเงินไม่ถูกต้อง");
    if (form.start && form.end && form.start >= form.end) return void toast.error("วันเริ่มต้องก่อนวันสิ้นสุด");
    setSaving(true);
    const body: Record<(typeof PAYMENT_SETTING_KEYS)[number], string> = {
      payment_bank_name: form.bankName.trim(),
      payment_biller_id: form.billerId,
      payment_comp_code: form.compCode.trim(),
      payment_amount: form.amount,
      payment_academic_year: form.academicYear.trim(),
      payment_start: form.start?.toISOString() ?? "",
      payment_end: form.end?.toISOString() ?? "",
      payment_header: form.header.trim(),
      payment_program: form.program.trim(),
    };
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (!res.ok) return void toast.error((await res.json().catch(() => null))?.error || "บันทึกไม่สำเร็จ");
    toast.success("บันทึกการตั้งค่าการชำระเงินแล้ว");
    onClose();
  };

  const ready = !!form && form.billerId.length === 15 && Number(form.amount) > 0;

  return (
    <Modal
      title="ตั้งค่าใบแจ้งชำระเงิน"
      subtitle="ค่าธรรมเนียมสมัครสอบรอบสอง"
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn flex-1">ยกเลิก</button>
          <button type="button" onClick={save} disabled={!form || saving} className="btn btn-dark flex-1">
            {saving && <Loader2 className="animate-spin" />}
            บันทึก
          </button>
        </>
      }
    >
      {!form ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-stone-500">
            ใช้ข้อมูลตามสัญญา Bill Payment ที่โครงการทำกับธนาคาร นักเรียนจะพิมพ์ใบแจ้งชำระเงินได้เมื่อกรอก Biller ID และจำนวนเงินแล้ว
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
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
              <label className="field-label">เริ่มชำระ</label>
              <DatePicker {...datePickerProps} selected={form.start} onChange={(d: Date | null) => set("start", d)} placeholderText="ไม่กำหนด" />
            </div>
            <div>
              <label className="field-label">สิ้นสุดการชำระ</label>
              <DatePicker {...datePickerProps} selected={form.end} onChange={(d: Date | null) => set("end", d)} placeholderText="ไม่กำหนด" minDate={form.start ?? undefined} />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="pay-header">หัวเอกสาร (บรรทัดละหนึ่งข้อความ เว้นว่างเพื่อใช้ค่าเริ่มต้น)</label>
              <textarea
                id="pay-header"
                rows={4}
                className="field field-sm h-auto py-2 leading-6"
                value={form.header}
                onChange={(e) => set("header", e.target.value)}
                placeholder={defaultPaymentHeader(form.academicYear).join(String.fromCharCode(10))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="pay-program">สมัครสอบเข้าโรงเรียน (เว้นว่างเพื่อใช้ค่าเริ่มต้น)</label>
              <input id="pay-program" className="field field-sm" value={form.program} onChange={(e) => set("program", e.target.value)} placeholder={DEFAULT_PAYMENT_PROGRAM} />
            </div>
          </div>
          <p className={`rounded-xl px-4 py-3 text-sm ${ready ? "bg-ci-green-50 text-ci-green-800" : "bg-ci-yellow-50 text-ci-yellow-900"}`}>
            {ready ? "พร้อมใช้งาน: นักเรียนที่เลือกชำระค่าธรรมเนียมพิมพ์ใบแจ้งชำระเงินได้" : "ยังไม่พร้อม: นักเรียนจะเห็นว่า “ยังไม่เปิดให้ชำระเงิน”"}
          </p>
        </div>
      )}
    </Modal>
  );
}
