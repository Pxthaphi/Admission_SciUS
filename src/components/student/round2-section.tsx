"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { toast } from "sonner";
import {
  AlertTriangle, BadgeCheck, CheckCircle2, CircleSlash, HandCoins, Loader2, Lock,
  Printer, ReceiptText, RefreshCw,
} from "lucide-react";
import { Banner, FileSlot, thDateTime } from "@/components/student/ui";
import { CopyButton } from "@/app/(student)/student/invoice/copy-button";

type Doc = { type: string; fileUrl: string; uploadedAt: string };
type Round2 = {
  intent: "PENDING" | "CONFIRMED" | "WAIVED";
  intentAt: string | null;
  feeOption: "PAY" | "EXEMPT" | null;
  documents: Doc[];
  review: { status: string; remark: string | null; revisionDocTypes: string[] };
  payment: {
    ready: boolean;
    /** "bill": print the Bill Payment slip; "transfer": transfer to the bank account. */
    method: "bill" | "transfer" | null;
    transfer: { bank: string; accountNo: string; accountName: string } | null;
    amount: number;
    start: string | null;
    end: string | null;
  };
};

const thDate = (d: string) => new Date(d).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });

/**
 * Step 1 of the round-two sign-up, on the home page:
 * confirm (one click) or give up the right to sit (waiver letter required), then, for those
 * who confirm, pay the fee (slip) or ask for an exemption (school letter).
 */
export function Round2Section() {
  const [data, setData] = useState<Round2 | null>(null);
  const [waiving, setWaiving] = useState(false); // picked "give up" but not submitted yet
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = () =>
    fetch("/api/student/round2")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Round2) => {
        setData(d);
        setFailed(false);
      })
      .catch(() => setFailed(true));

  useEffect(() => {
    load();
  }, []);

  if (!data) {
    return (
      <section id="round2" className="flex scroll-mt-20 flex-col items-center gap-4 rounded-[1.75rem] bg-white px-6 py-12 text-center ring-1 ring-stone-200/80">
        {failed ? (
          <>
            <p className="text-stone-600">โหลดข้อมูลการยืนยันสิทธิ์ไม่สำเร็จ</p>
            <button type="button" onClick={load} className="inline-flex h-11 items-center gap-2 rounded-full bg-stone-100 px-5 font-bold text-stone-800 hover:bg-stone-200">
              <RefreshCw className="h-4 w-4" />
              ลองอีกครั้ง
            </button>
          </>
        ) : (
          <Loader2 className="h-6 w-6 animate-spin text-ci-green-700" aria-label="กำลังโหลด" />
        )}
      </section>
    );
  }

  const locked = data.review.status === "APPROVED";
  const revision = data.review.status === "REVISION" ? data.review.revisionDocTypes : [];
  const docOf = (t: string) => data.documents.find((d) => d.type === t);
  const showWaive = data.intent === "WAIVED" || waiving;

  const save = async (body: { intent?: string; feeOption?: string }) => {
    setBusy(true);
    const res = await fetch("/api/student/round2", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      toast.error((await res.json()).error || "บันทึกไม่สำเร็จ");
      return false;
    }
    const next: Round2 = await res.json();
    setData(next);
    if (next.review.status === "REVISION") await recheck();
    return true;
  };

  const confirmIntent = async () => {
    if (locked || data.intent === "CONFIRMED") return;
    const r = await Swal.fire({
      icon: "question",
      title: "ยืนยันสิทธิ์เข้าสอบรอบสอง?",
      text: "ขั้นต่อไปคือชำระค่าธรรมเนียม หรือขอยกเว้นค่าธรรมเนียม",
      showCancelButton: true,
      confirmButtonText: "ยืนยันสิทธิ์",
      confirmButtonColor: "#017a38",
      cancelButtonText: "ยกเลิก",
    });
    if (!r.isConfirmed) return;
    if (await save({ intent: "CONFIRMED" })) {
      setWaiving(false);
      toast.success("ยืนยันสิทธิ์เรียบร้อย");
    }
  };

  const submitWaive = async () => {
    const r = await Swal.fire({
      icon: "warning",
      title: "สละสิทธิ์เข้าสอบรอบสอง?",
      text: "เมื่อเจ้าหน้าที่ตรวจสอบหนังสือสละสิทธิ์แล้ว จะไม่สามารถกลับมาสอบได้",
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonText: "สละสิทธิ์",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#d8441a",
    });
    if (!r.isConfirmed) return;
    if (await save({ intent: "WAIVED" })) {
      setWaiving(false);
      toast.success("ส่งเรื่องสละสิทธิ์แล้ว รอเจ้าหน้าที่ตรวจสอบ");
    }
  };

  // While staff have asked for changes, ask the server to move the review back to "pending"
  // once everything it needs has been sent again (the server decides).
  const recheck = async () => {
    const res = await fetch("/api/student/documents/revision-check", { method: "POST" });
    if (res.ok) {
      toast.success("ส่งเอกสารแก้ไขครบแล้ว รอเจ้าหน้าที่ตรวจสอบอีกครั้ง");
      await load();
    }
  };

  const afterUpload = async () => {
    await load();
    if (data.review.status === "REVISION") await recheck();
  };

  return (
    <section id="round2" aria-labelledby="round2-title" className="scroll-mt-20 rounded-[1.75rem] bg-white px-5 py-6 ring-1 ring-stone-200/80 sm:p-6">
      <h2 id="round2-title" className="text-xl font-bold text-stone-900">ยืนยันสิทธิ์สอบรอบสอง</h2>
      <p className="mt-1 text-stone-500">ทำ 2 ขั้นตอนนี้ให้ครบ แล้วรอเจ้าหน้าที่ตรวจสอบ</p>

      {locked && (
        <Banner className="mt-5" tone="success" icon={<BadgeCheck className="h-5 w-5" />} title="เจ้าหน้าที่ตรวจสอบเรียบร้อยแล้ว">
          ส่วนนี้แก้ไขไม่ได้แล้ว หากต้องเปลี่ยนแปลง กรุณาติดต่อเจ้าหน้าที่
        </Banner>
      )}
      {revision.length > 0 && (
        <Banner className="mt-5" tone="warning" icon={<AlertTriangle className="h-5 w-5" />} title="มีเอกสารต้องส่งใหม่">
          อัปโหลดไฟล์ที่มีป้าย &quot;ต้องแก้ไข&quot; อีกครั้ง
          {data.review.remark && <span className="mt-2 block whitespace-pre-line">หมายเหตุจากเจ้าหน้าที่: {data.review.remark}</span>}
        </Banner>
      )}

      <div className="mt-6">
        {/* 1. Confirm or give up */}
        <Step n={1} title="ยืนยันหรือสละสิทธิ์" done={data.intent !== "PENDING"} last={data.intent !== "CONFIRMED" || waiving}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice
              selected={data.intent === "CONFIRMED" && !waiving}
              disabled={locked || busy}
              onClick={confirmIntent}
              tone="primary"
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="ยืนยันสิทธิ์"
              text="เข้าสอบรอบสอง ไม่ต้องแนบเอกสาร"
            />
            <Choice
              selected={showWaive}
              disabled={locked || busy}
              onClick={() => setWaiving(true)}
              tone="danger"
              icon={<CircleSlash className="h-5 w-5" />}
              title="สละสิทธิ์"
              text="ไม่เข้าสอบ ต้องแนบหนังสือสละสิทธิ์"
            />
          </div>

          {data.intent === "CONFIRMED" && !waiving && data.intentAt && (
            <p className="mt-3 text-sm text-ci-green-700">ยืนยันสิทธิ์แล้ว เมื่อ {thDateTime(data.intentAt)}</p>
          )}

          {showWaive && (
            <div className="mt-4 space-y-4">
              <FileSlot
                type="INTENT_WAIVE"
                label="หนังสือสละสิทธิ์"
                hint="ลงลายมือชื่อนักเรียนและผู้ปกครอง"
                doc={docOf("INTENT_WAIVE")}
                needsRevision={revision.includes("INTENT_WAIVE")}
                locked={locked}
                onChanged={afterUpload}
              />
              {data.intent === "WAIVED" ? (
                <p className="text-sm text-ci-orange-700">ส่งเรื่องสละสิทธิ์แล้ว{data.intentAt ? ` เมื่อ ${thDateTime(data.intentAt)}` : ""}</p>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={submitWaive}
                    disabled={!docOf("INTENT_WAIVE") || busy}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ci-orange-600 px-6 font-bold text-white transition-colors hover:bg-ci-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <CircleSlash className="h-5 w-5" />}
                    ยืนยันการสละสิทธิ์
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaiving(false)}
                    className="h-12 rounded-full bg-stone-100 px-6 font-bold text-stone-700 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500"
                  >
                    ยกเลิก
                  </button>
                  {!docOf("INTENT_WAIVE") && <span className="text-sm text-stone-500">แนบหนังสือก่อน จึงจะยืนยันได้</span>}
                </div>
              )}
            </div>
          )}
        </Step>

        {/* 2. Fee: only after confirming */}
        {data.intent === "CONFIRMED" && !waiving && (
          <Step
            n={2}
            title="ค่าธรรมเนียมสมัครสอบ"
            done={!!data.feeOption && !!docOf(data.feeOption === "PAY" ? "FEE_PAYMENT" : "FEE_EXEMPT")}
            last
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice
                selected={data.feeOption === "PAY"}
                disabled={locked || busy}
                onClick={() => save({ feeOption: "PAY" })}
                tone="primary"
                icon={<HandCoins className="h-5 w-5" />}
                title={data.payment.amount ? `ชำระ ${data.payment.amount.toLocaleString("th-TH")} บาท` : "ชำระค่าธรรมเนียม"}
                text="แนบสลิปโอนเงิน หรือใบเสร็จจากธนาคาร"
              />
              <Choice
                selected={data.feeOption === "EXEMPT"}
                disabled={locked || busy}
                onClick={() => save({ feeOption: "EXEMPT" })}
                tone="primary"
                icon={<ReceiptText className="h-5 w-5" />}
                title="ขอยกเว้นค่าธรรมเนียม"
                text="แนบหนังสือขอยกเว้นจากโรงเรียน"
              />
            </div>

            {data.feeOption === "PAY" && (
              <div className="mt-4 space-y-4">
                {data.payment.method === "transfer" && data.payment.transfer ? (
                  <div className="rounded-2xl bg-stone-50 p-4">
                    <p className="font-bold text-stone-900">โอนเงินเข้าบัญชี</p>
                    <p className="mt-1 text-sm text-stone-500">
                      {data.payment.amount ? `จำนวน ${data.payment.amount.toLocaleString("th-TH")} บาท` : ""}
                      {data.payment.start && data.payment.end ? ` ภายใน ${thDate(data.payment.start)} – ${thDate(data.payment.end)}` : ""}
                      {" "}แล้วแนบสลิปด้านล่าง
                    </p>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-6">
                      <dt className="text-sm text-stone-500 sm:pt-0.5">ธนาคาร</dt>
                      <dd className="-mt-2 font-bold text-stone-900 sm:mt-0">{data.payment.transfer.bank}</dd>
                      <dt className="text-sm text-stone-500 sm:pt-2.5">เลขบัญชี</dt>
                      <dd className="-mt-2 flex items-center gap-3 sm:mt-0">
                        <span className="font-mono text-xl font-bold tabular-nums tracking-wide text-stone-900">{data.payment.transfer.accountNo}</span>
                        <CopyButton value={data.payment.transfer.accountNo.replace(/\D/g, "")} label="เลขบัญชี" />
                      </dd>
                      <dt className="text-sm text-stone-500 sm:pt-0.5">ชื่อบัญชี</dt>
                      <dd className="-mt-2 font-bold text-stone-900 sm:mt-0">{data.payment.transfer.accountName}</dd>
                    </dl>
                  </div>
                ) : (
                <div className="flex flex-col gap-4 rounded-2xl bg-stone-50 p-4 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="font-bold text-stone-900">พิมพ์ใบแจ้งชำระเงิน</p>
                    <p className="mt-1 text-sm text-stone-500">
                      สแกน QR Code หรือบาร์โค้ดผ่านแอปธนาคาร
                      {data.payment.start && data.payment.end ? ` ภายใน ${thDate(data.payment.start)} – ${thDate(data.payment.end)}` : ""}
                    </p>
                  </div>
                  {data.payment.ready ? (
                    <a
                      href="/student/invoice"
                      target="_blank"
                      className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ci-green-700 px-6 font-bold text-white transition-colors hover:bg-ci-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500"
                    >
                      <Printer className="h-5 w-5" />
                      เปิดใบแจ้งชำระเงิน
                    </a>
                  ) : (
                    <span className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-stone-200 px-6 text-stone-500">
                      <Lock className="h-4 w-4" />
                      ยังไม่เปิดให้ชำระเงิน
                    </span>
                  )}
                </div>
                )}
                <FileSlot
                  type="FEE_PAYMENT"
                  label="สลิปโอนเงิน หรือใบเสร็จจากธนาคาร"
                  hint="แนบหลังชำระเงินแล้ว"
                  doc={docOf("FEE_PAYMENT")}
                  needsRevision={revision.includes("FEE_PAYMENT")}
                  locked={locked}
                  onChanged={afterUpload}
                />
              </div>
            )}

            {data.feeOption === "EXEMPT" && (
              <div className="mt-4">
                <FileSlot
                  type="FEE_EXEMPT"
                  label="หนังสือขอยกเว้นค่าธรรมเนียมจากโรงเรียน"
                  hint="ลงนามโดยผู้บริหารสถานศึกษา"
                  doc={docOf("FEE_EXEMPT")}
                  needsRevision={revision.includes("FEE_EXEMPT")}
                  locked={locked}
                  onChanged={afterUpload}
                />
              </div>
            )}
          </Step>
        )}
      </div>
    </section>
  );
}

function Step({ n, title, done, last = false, children }: { n: number; title: string; done: boolean; last?: boolean; children: React.ReactNode }) {
  // Phones: number and title on one line, content full width. Wider: content hangs off a rail.
  return (
    <div className={last ? "" : "pb-8 sm:pb-0"}>
      <div className="flex items-center gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            done ? "bg-ci-green-700 text-white" : "bg-stone-100 text-stone-500"
          }`}
        >
          {done ? <CheckCircle2 className="h-4 w-4" aria-label="เสร็จแล้ว" /> : n}
        </span>
        <h3 className="font-bold text-stone-900">{title}</h3>
      </div>
      <div className={`mt-3 sm:ml-4 sm:border-l sm:pl-7 ${last ? "sm:border-transparent" : "sm:border-stone-200 sm:pb-8"}`}>{children}</div>
    </div>
  );
}

function Choice({
  selected, disabled, onClick, tone, icon, title, text,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  tone: "primary" | "danger";
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  const on = tone === "primary" ? "border-ci-green-700 bg-ci-green-50 ring-1 ring-ci-green-700" : "border-ci-orange-600 bg-ci-orange-50 ring-1 ring-ci-orange-600";
  const iconOn = tone === "primary" ? "bg-ci-green-700 text-white" : "bg-ci-orange-600 text-white";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled && !selected}
      aria-pressed={selected}
      className={`flex min-h-20 items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${
        selected ? on : "border-stone-200 hover:border-stone-300 hover:bg-stone-50"
      } ${disabled ? "pointer-events-none" : ""}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${selected ? iconOn : "bg-stone-100 text-stone-500"}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block font-bold text-stone-900">{title}</span>
        <span className="block text-sm text-stone-500">{text}</span>
      </span>
    </button>
  );
}
