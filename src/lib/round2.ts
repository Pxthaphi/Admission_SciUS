/**
 * Round-two sign-up: the student confirms (one click) or gives up the right to sit the
 * round-two exam (waiver letter required). Those who confirm then pay the exam fee (slip)
 * or ask for an exemption (school letter). Shared by the student pages, the admin review
 * and the printable payment slip.
 */

export type Intent = "PENDING" | "CONFIRMED" | "WAIVED";
export type FeeOption = "PAY" | "EXEMPT";

export const ROUND2_DOC_LABELS: Record<string, string> = {
  INTENT_CONFIRM: "แจ้งความจำนง",
  INTENT_WAIVE: "หนังสือสละสิทธิ์",
  FEE_PAYMENT: "หลักฐานชำระค่าธรรมเนียม",
  FEE_EXEMPT: "หนังสือขอยกเว้นค่าธรรมเนียม",
};

/** Every round-two document type, in display order. */
export const ROUND2_DOC_TYPES = ["INTENT_CONFIRM", "INTENT_WAIVE", "FEE_PAYMENT", "FEE_EXEMPT"] as const;

/**
 * Students who used the old flow uploaded a signed intent form and a slip; they count as
 * having confirmed and chosen to pay, so no data migration is needed.
 */
export function effectiveIntent(intentStatus: string | null | undefined, uploaded: string[]): Intent {
  if (intentStatus === "CONFIRMED" || intentStatus === "WAIVED") return intentStatus;
  return uploaded.includes("INTENT_CONFIRM") ? "CONFIRMED" : "PENDING";
}

export function effectiveFeeOption(feeOption: string | null | undefined, uploaded: string[]): FeeOption | null {
  if (feeOption === "PAY" || feeOption === "EXEMPT") return feeOption;
  if (uploaded.includes("FEE_PAYMENT")) return "PAY";
  if (uploaded.includes("FEE_EXEMPT")) return "EXEMPT";
  return null;
}

/** The documents that matter for this student's choices (what staff review). */
export function round2DocTypes(intent: Intent, fee: FeeOption | null, uploaded: string[]): string[] {
  if (intent === "WAIVED") return ["INTENT_WAIVE"];
  const types: string[] = [];
  if (uploaded.includes("INTENT_CONFIRM")) types.push("INTENT_CONFIRM");
  if (fee === "EXEMPT") types.push("FEE_EXEMPT");
  else types.push("FEE_PAYMENT");
  return types;
}

/** Step 1 is done when the choice is made and the documents it needs are uploaded. */
export function round2Complete(intent: Intent, fee: FeeOption | null, uploaded: string[]) {
  if (intent === "PENDING") return false;
  if (intent === "WAIVED") return uploaded.includes("INTENT_WAIVE");
  if (!fee) return false;
  return uploaded.includes(fee === "PAY" ? "FEE_PAYMENT" : "FEE_EXEMPT");
}

/* ── Payment slip (Cross Bank Bill Payment) ─────────────────────────────── */

export const PAYMENT_SETTING_KEYS = [
  "payment_biller_id",
  "payment_comp_code",
  "payment_bank_name",
  "payment_amount",
  "payment_start",
  "payment_end",
  "payment_academic_year",
  "payment_header",
  "payment_program",
  "payment_transfer_bank",
  "payment_transfer_account_no",
  "payment_transfer_account_name",
  "payment_transfer_branch",
  "payment_method",
] as const;

/** "bill": students print the Bill Payment slip; "transfer": they transfer to the bank account. */
export type PaymentMethod = "bill" | "transfer";

export type PaymentSettings = {
  billerId: string;
  compCode: string;
  bankName: string;
  amount: number;
  start: string | null;
  end: string | null;
  academicYear: string;
  /** Title lines at the top of each half of the slip. */
  header: string[];
  /** "สมัครสอบเข้าโรงเรียน" on the slip. */
  program: string;
  /** An ordinary bank account, for when the project has no Bill Payment agreement. */
  /** Bank id from lib/banks (older settings: the bank's name typed in). */
  transferBank: string;
  transferBranch: string;
  transferAccountNo: string;
  transferAccountName: string;
  /** The method staff picked; inferred from what is filled in for settings saved before the choice existed. */
  method: PaymentMethod;
};

export const defaultPaymentHeader = (academicYear: string) => [
  "ใบแจ้งการชำระเงินระบบ Cross Bank Bill Payment",
  "การสมัครสอบคัดเลือกนักเรียนเข้าศึกษาชั้นมัธยมศึกษาปีที่ 4 รอบที่ 2",
  "โครงการห้องเรียนวิทยาศาสตร์ในโรงเรียน โดยการกำกับดูแลของมหาวิทยาลัย (วมว.)",
  `มหาวิทยาลัยทักษิณ${academicYear ? ` ปีการศึกษา ${academicYear}` : ""}`,
];
export const DEFAULT_PAYMENT_PROGRAM = "โครงการ วมว. มหาวิทยาลัยทักษิณ";

export function readPaymentSettings(map: Record<string, string | undefined>): PaymentSettings {
  return {
    billerId: (map.payment_biller_id ?? "").replace(/\D/g, ""),
    compCode: map.payment_comp_code ?? "",
    bankName: map.payment_bank_name ?? "",
    amount: Number(map.payment_amount ?? 0) || 0,
    start: map.payment_start || null,
    end: map.payment_end || null,
    academicYear: map.payment_academic_year ?? "",
    header: (map.payment_header ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    program: (map.payment_program ?? "").trim(),
    transferBank: (map.payment_transfer_bank ?? "").trim(),
    transferBranch: (map.payment_transfer_branch ?? "").trim(),
    transferAccountNo: (map.payment_transfer_account_no ?? "").trim(),
    transferAccountName: (map.payment_transfer_account_name ?? "").trim(),
    method:
      map.payment_method === "bill" || map.payment_method === "transfer"
        ? map.payment_method
        : (map.payment_biller_id ?? "").replace(/\D/g, "").length !== 15 &&
            map.payment_transfer_bank && map.payment_transfer_account_no && map.payment_transfer_account_name
          ? "transfer"
          : "bill",
  };
}

/** A slip can be printed once the Biller ID (15 digits) and the amount are set. */
export const paymentReady = (p: PaymentSettings) => p.billerId.length === 15 && p.amount > 0;

/** Bank, account number and account name all set. */
export const transferAccountSet = (p: PaymentSettings) => !!(p.transferBank && p.transferAccountNo && p.transferAccountName);

/** The picked method once its details and the amount are filled in; null until then. */
export const methodReady = (p: PaymentSettings, method: PaymentMethod) =>
  method === "bill" ? paymentReady(p) : p.amount > 0 && transferAccountSet(p);

/** How students pay now: the method staff picked, or null while it is not ready. */
export function paymentMethod(p: PaymentSettings): PaymentMethod | null {
  return methodReady(p, p.method) ? p.method : null;
}

/** Ref 1 / Ref 2 printed on the slip and encoded in the barcode and QR. */
export function paymentRefs(student: { examId: string | null; nationalId: string }) {
  return { ref1: (student.examId || student.nationalId).toUpperCase(), ref2: student.nationalId };
}

/**
 * Thai Bankers' Association bill-payment data, used for both the Code 128 barcode and the
 * QR code (the same text, as on the bank's own slips):
 * "|" + Biller ID (tax ID + suffix, 15 digits) CR Ref1 CR Ref2 CR amount in satang.
 */
const CR = String.fromCharCode(13);

export function billPaymentData(billerId: string, ref1: string, ref2: string, amount: number) {
  const satang = String(Math.round(amount * 100));
  const parts = [`|${billerId}`, ref1, ref2, satang];
  return {
    raw: parts.join(CR), // QR content
    barcode: parts.join("^013"), // bwip-js escape for CR (with `parse: true`)
    text: parts.join(" "), // printed under the barcode
  };
}

/** 200 → "สองร้อยบาทถ้วน" */
export function bahtText(amount: number) {
  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const units = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  const read = (n: number): string => {
    if (n === 0) return "";
    if (n >= 1_000_000) return read(Math.floor(n / 1_000_000)) + "ล้าน" + read(n % 1_000_000);
    const s = String(n);
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const d = Number(s[i]);
      const pos = s.length - i - 1;
      if (d === 0) continue;
      if (pos === 0 && d === 1 && s.length > 1) out += "เอ็ด";
      else if (pos === 1 && d === 2) out += "ยี่";
      else if (pos === 1 && d === 1) out += "";
      else out += digits[d];
      out += units[pos];
    }
    return out;
  };
  const baht = Math.floor(amount);
  const satang = Math.round((amount - baht) * 100);
  const bahtPart = baht ? `${read(baht)}บาท` : "";
  return satang ? `${bahtPart}${read(satang)}สตางค์` : `${bahtPart || "ศูนย์บาท"}ถ้วน`;
}
