"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import DatePicker, { registerLocale } from "react-datepicker";
import { th } from "date-fns/locale";
import { toast } from "sonner";
import { Building2, CircleAlert, CircleCheck, Loader2, QrCode, Save } from "lucide-react";
import { PageHeader, PageLoader } from "@/components/admin/ui";
import { BankLogo, BankTransferCard } from "@/components/shared/bank-transfer-card";
import { BANKS, findBank } from "@/lib/banks";
import { useIsViewer } from "@/hooks/use-is-viewer";
import {
  DEFAULT_PAYMENT_PROGRAM, PAYMENT_SETTING_KEYS, defaultPaymentHeader, readPaymentSettings, type PaymentMethod,
} from "@/lib/round2";

registerLocale("th", th);

type Form = {
  method: PaymentMethod;
  bankName: string;
  billerId: string;
  compCode: string;
  transferBank: string;
  transferBranch: string;
  transferAccountNo: string;
  transferAccountName: string;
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
  payment_method: f.method,
  payment_bank_name: f.bankName.trim(),
  payment_biller_id: f.billerId,
  payment_comp_code: f.compCode.trim(),
  payment_transfer_bank: f.transferBank.trim(),
  payment_transfer_branch: f.transferBranch.trim(),
  payment_transfer_account_no: f.transferAccountNo.trim(),
  payment_transfer_account_name: f.transferAccountName.trim(),
  payment_amount: f.amount,
  payment_academic_year: f.academicYear.trim(),
  payment_start: f.start?.toISOString() ?? "",
  payment_end: f.end?.toISOString() ?? "",
  payment_header: f.header.trim(),
  payment_program: f.program.trim(),
});

/** Details of each method, without the amount (shared by both). */
const detailsDone = (f: Form, m: PaymentMethod) =>
  m === "bill"
    ? f.billerId.length === 15
    : !!(f.transferBank.trim() && f.transferAccountNo.trim() && f.transferAccountName.trim());

const METHODS: { id: PaymentMethod; title: string; text: string; icon: typeof QrCode }[] = [
  { id: "bill", title: "Bill Payment", text: "นักเรียนพิมพ์ใบแจ้งชำระ สแกน QR Code หรือบาร์โค้ดจ่ายผ่านธนาคาร", icon: QrCode },
  { id: "transfer", title: "โอนเข้าบัญชีธนาคาร", text: "นักเรียนโอนเงินเข้าบัญชีของโครงการ แล้วแนบสลิป", icon: Building2 },
];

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
 * How students pay the round-2 exam fee. Staff pick one method: the Bill Payment slip (needs the
 * project's Biller ID, 15 digits) or a transfer to an ordinary bank account. Only the picked
 * method's details are shown; the other's are kept, so switching back needs no retyping. The
 * amount and payment window apply to both.
 */
export default function PaymentSettingsPage() {
  const isViewer = useIsViewer();
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(withBasePath("/api/admin/settings"))
      .then((r) => r.json())
      .then((map: Record<string, string>) => {
        const p = readPaymentSettings(map);
        // Settings typed before the bank list: "ธนาคารกรุงไทย สาขา..." becomes the bank and the branch
        const bank = findBank(p.transferBank);
        const typedBranch =
          bank && p.transferBank !== bank.id ? p.transferBank.slice(bank.th.length).trim().replace(/^สาขา\s*/, "") : "";
        const f: Form = {
          method: p.method,
          bankName: p.bankName,
          billerId: p.billerId,
          compCode: p.compCode,
          transferBank: bank?.id ?? p.transferBank,
          transferBranch: p.transferBranch || typedBranch,
          transferAccountNo: p.transferAccountNo,
          transferAccountName: p.transferAccountName,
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
    const transferFields = [form.transferBank, form.transferAccountNo, form.transferAccountName].map((v) => v.trim());
    if (transferFields.some(Boolean) && !transferFields.every(Boolean)) {
      return void toast.error("กรอกบัญชีธนาคารให้ครบทั้งธนาคาร เลขบัญชี และชื่อบัญชี หรือเว้นว่างทั้งหมด");
    }
    if (form.amount && !(Number(form.amount) > 0)) return void toast.error("จำนวนเงินไม่ถูกต้อง");
    if (form.start && form.end && form.start >= form.end) return void toast.error("วันเริ่มต้องก่อนวันสิ้นสุด");
    setSaving(true);
    const body = toBody(form);
    const res = await fetch(withBasePath("/api/admin/settings"), {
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

  const hasAmount = Number(form.amount) > 0;
  const details = detailsDone(form, form.method);
  const ready = details && hasAmount;
  const missing = [
    !details && (form.method === "bill" ? "Biller ID" : "บัญชีธนาคาร"),
    !hasAmount && "ค่าธรรมเนียม",
  ].filter(Boolean).join(" และ ");
  const amountField = (
    <div>
      <label className="field-label" htmlFor="pay-amount">ค่าธรรมเนียม (ยอดที่ให้ชำระ)</label>
      <div className="relative">
        <input
          id="pay-amount"
          className="field field-sm pr-12 tabular-nums"
          inputMode="decimal"
          value={form.amount}
          onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="เช่น 200"
        />
        <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">บาท</span>
      </div>
      <p className="mt-1 text-xs text-stone-500">ใช้ยอดเดียวกันทั้งสองวิธี</p>
    </div>
  );
  const methodName = form.method === "bill" ? "พิมพ์ใบแจ้งชำระเงิน (Bill Payment)" : "โอนเงินเข้าบัญชีธนาคาร แล้วแนบสลิป";

  return (
    <form onSubmit={save} className="pb-8">
      <PageHeader
        title="ตั้งค่าการชำระเงิน"
        description="ค่าธรรมเนียมสมัครสอบรอบสอง ของนักเรียนที่เลือกชำระเงิน"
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
            ? `พร้อมใช้งาน: นักเรียน${methodName}`
            : `ยังไม่พร้อม: กรอก${missing}ก่อน ระหว่างนี้นักเรียนจะเห็นว่า “ยังไม่เปิดให้ชำระเงิน”`}
          {dirty && <b className="ml-1">(ยังไม่ได้บันทึก)</b>}
        </span>
      </div>

      <fieldset disabled={isViewer} className="space-y-5">
        <section className="panel p-5 sm:p-6">
          <h2 id="pay-method" className="text-base font-bold text-stone-900">วิธีรับชำระเงิน</h2>
          <p className="mt-1 text-sm text-stone-500">นักเรียนจะเห็นเฉพาะวิธีที่เลือก สลับได้ตลอด ข้อมูลของแต่ละวิธีเก็บไว้แยกกัน</p>

          <div role="radiogroup" aria-labelledby="pay-method" className="mt-5 grid gap-3 sm:grid-cols-2">
            {METHODS.map((m) => {
              const on = form.method === m.id;
              const done = detailsDone(form, m.id);
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("method", m.id)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 disabled:cursor-not-allowed ${
                    on ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900" : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      on ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-500"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-bold text-stone-900">{m.title}</span>
                      <span
                        className={`rounded-full px-2 text-xs font-bold ${
                          done ? "bg-ci-green-50 text-ci-green-800" : "bg-stone-100 text-stone-500"
                        }`}
                      >
                        {done ? "กรอกข้อมูลแล้ว" : "ยังไม่ได้กรอกข้อมูล"}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm text-stone-500">{m.text}</span>
                  </span>
                  <span
                    aria-hidden
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      on ? "border-stone-900" : "border-stone-300"
                    }`}
                  >
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-stone-900" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 border-t border-stone-100 pt-6">
            {form.method === "bill" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                  <p className="text-sm font-bold text-stone-700 sm:col-span-2">ข้อมูลตามสัญญา Bill Payment ที่โครงการทำกับธนาคาร</p>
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
                {amountField}
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:items-start xl:gap-10">
                <div className="grid content-start gap-4 sm:grid-cols-2">
                    <p className="text-sm font-bold text-stone-700 sm:col-span-2">บัญชีที่ให้นักเรียนโอนเงินเข้า</p>
                    <div>
                      <label className="field-label" htmlFor="pay-tr-bank">ธนาคาร</label>
                      <div className="flex items-center gap-2">
                        <BankLogo bank={findBank(form.transferBank)} size={36} />
                        <select
                          id="pay-tr-bank"
                          className="field field-sm min-w-0 flex-1"
                          value={findBank(form.transferBank)?.id ?? ""}
                          onChange={(e) => set("transferBank", e.target.value)}
                        >
                          <option value="">เลือกธนาคาร</option>
                          {BANKS.map((b) => (
                            <option key={b.id} value={b.id}>{b.th} ({b.id})</option>
                          ))}
                        </select>
                      </div>
                      {form.transferBank && !findBank(form.transferBank) && (
                        <p className="mt-1 text-sm text-ci-yellow-900">เดิมพิมพ์ไว้ว่า “{form.transferBank}” เลือกธนาคารจากรายการอีกครั้ง</p>
                      )}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pay-tr-branch">สาขา (ไม่บังคับ)</label>
                      <input id="pay-tr-branch" className="field field-sm" value={form.transferBranch} onChange={(e) => set("transferBranch", e.target.value)} placeholder="เช่น มหาวิทยาลัยทักษิณ" />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pay-tr-no">เลขบัญชี</label>
                      <input
                        id="pay-tr-no"
                        className="field field-sm font-mono tabular-nums"
                        inputMode="numeric"
                        maxLength={20}
                        value={form.transferAccountNo}
                        onChange={(e) => set("transferAccountNo", e.target.value.replace(/[^\d-]/g, ""))}
                        placeholder="เช่น 123-4-56789-0"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pay-tr-name">ชื่อบัญชี</label>
                      <input id="pay-tr-name" className="field field-sm" value={form.transferAccountName} onChange={(e) => set("transferAccountName", e.target.value)} placeholder="เช่น โครงการ วมว. มหาวิทยาลัยทักษิณ" />
                    </div>
                  {amountField}
                </div>
                <div className="lg:sticky lg:top-6">
                  <p className="field-label">ตัวอย่างที่นักเรียนเห็น</p>
                  <BankTransferCard
                    bank={form.transferBank}
                    branch={form.transferBranch}
                    accountNo={form.transferAccountNo}
                    accountName={form.transferAccountName}
                    amount={Number(form.amount) || undefined}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        <Section title="ปีการศึกษาและช่วงเวลาชำระ" description="ใช้กับทั้งสองวิธี เว้นวันเริ่ม / วันสิ้นสุดว่างไว้ ถ้าไม่ต้องการจำกัดช่วงเวลา">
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

        {form.method === "bill" && (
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
        )}
      </fieldset>
    </form>
  );
}
