import { withBasePath } from "@/lib/base-path";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import bwipjs from "bwip-js/node";
import { AlertTriangle, ArrowLeft, CalendarClock, Lock, Upload } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PAYMENT_PROGRAM, PAYMENT_SETTING_KEYS, bahtText, billPaymentData, defaultPaymentHeader, effectiveIntent,
  paymentMethod, readPaymentSettings,
} from "@/lib/round2";
import { Banner } from "@/components/student/ui";
import { panel, quietButton } from "@/components/student/styles";
import { cn } from "@/lib/utils";
import { PrintButton } from "./print-button";
import { FitPaper } from "./fit-paper";
import { CopyButton } from "@/components/shared/copy-button";
import { QrCardButton } from "./qr-card";

export const dynamic = "force-dynamic";
export const metadata = { title: "ใบแจ้งการชำระเงิน" };

const TZ = "Asia/Bangkok";
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("th-TH", { timeZone: TZ, ...o });
const longDate = (d: Date) => fmt(d, { day: "numeric", month: "long", year: "numeric" });
const hhmm = (d: Date) => fmt(d, { hour: "2-digit", minute: "2-digit", hour12: false });

/** "1 สิงหาคม – 31 สิงหาคม 2569" (the year once when both dates share it). */
function period(start: Date, end: Date) {
  const sameYear = fmt(start, { year: "numeric" }) === fmt(end, { year: "numeric" });
  return `${sameYear ? fmt(start, { day: "numeric", month: "long" }) : longDate(start)} – ${longDate(end)}`;
}

/** Prefixes as printed on the bank's slips: เด็กชาย → ด.ช. */
const SHORT_PREFIX: Record<string, string> = { เด็กชาย: "ด.ช.", เด็กหญิง: "ด.ญ.", นางสาว: "น.ส." };

/*
 * The slip is laid out in points on an A4 sheet (595.28 × 841.89 pt), at the same positions
 * as the bank's own Cross Bank Bill Payment slip, so it prints the same and the barcode and
 * QR code keep the size the bank's scanners expect.
 */
const PT = (n: number) => `${n}pt`;

function Text({
  x, y, w, align = "left", bold = false, size = 14, lh = 1.1, children,
}: {
  x: number;
  y: number;
  w?: number;
  align?: "left" | "center" | "right";
  bold?: boolean;
  size?: number;
  lh?: number;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: PT(x),
        top: PT(y + 0.6), // the font's line box sits 0.6pt above the PDF's glyph box
        width: w ? PT(w) : undefined,
        textAlign: align,
        fontWeight: bold ? 700 : 400,
        fontSize: PT(size),
        lineHeight: lh,
        whiteSpace: w ? "normal" : "nowrap",
      }}
    >
      {children}
    </div>
  );
}

// Rules are borders, not filled boxes: browsers drop backgrounds when printing unless
// "background graphics" is ticked, but always print borders.
const RULE = `${PT(0.96)} solid #000`;
const HLine = ({ y, x0 = 28.3, x1 = 567 }: { y: number; x0?: number; x1?: number }) => (
  <div style={{ position: "absolute", left: PT(x0), top: PT(y), width: PT(x1 - x0), height: 0, borderTop: RULE }} />
);
const VLine = ({ x, y0, y1 }: { x: number; y0: number; y1: number }) => (
  <div style={{ position: "absolute", left: PT(x), top: PT(y0), width: 0, height: PT(y1 - y0), borderLeft: RULE }} />
);

export default async function InvoicePage() {
  const session = await auth();
  if (!session || session.user.role !== "student") redirect("/login");

  const [student, settings] = await Promise.all([
    prisma.student.findUnique({
      where: { id: parseInt(session.user.id) },
      select: {
        prefix: true, firstName: true, lastName: true, nationalId: true, examId: true,
        intentStatus: true, documents: { select: { type: true } },
      },
    }),
    prisma.systemSetting.findMany({ where: { key: { in: [...PAYMENT_SETTING_KEYS] } } }),
  ]);
  if (!student) redirect("/login");

  const pay = readPaymentSettings(Object.fromEntries(settings.map((s) => [s.key, s.value])));
  const intent = effectiveIntent(student.intentStatus, student.documents.map((d) => d.type as string));
  const blocked =
    intent === "WAIVED" ? "สละสิทธิ์แล้ว ไม่ต้องชำระค่าธรรมเนียม"
    : pay.method === "transfer" ? "ชำระโดยโอนเงินเข้าบัญชี ดูเลขบัญชีได้ที่หน้าหลัก"
    : paymentMethod(pay) !== "bill" ? "ยังไม่เปิดให้พิมพ์ใบแจ้งชำระเงิน"
    : !student.examId ? "ยังไม่มีเลขประจำตัวสอบ กรุณาติดต่อเจ้าหน้าที่"
    : null;

  if (blocked || !student.examId) {
    return (
      <div className="mx-auto max-w-xl">
        <BackLink />
        <h1 className="mb-6 text-2xl font-bold text-stone-900 sm:text-[1.75rem]">ใบแจ้งชำระเงิน</h1>
        <div className={cn(panel, "flex flex-col items-center gap-3 px-6 py-14 text-center")}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-stone-400">
            <Lock className="h-6 w-6" />
          </span>
          <p className="font-bold text-stone-900">{blocked}</p>
          <p className="text-stone-500">ติดตามประกาศจากโครงการ เมื่อเปิดให้ชำระแล้วจะพิมพ์ใบแจ้งได้ที่นี่</p>
          <Link href="/student#round2" className={cn(quietButton, "mt-2")}>กลับหน้าหลัก</Link>
        </div>
      </div>
    );
  }

  const prefix = student.prefix ? (SHORT_PREFIX[student.prefix] ?? student.prefix) : "";
  const name = `${prefix}${student.firstName} ${student.lastName}`;
  const ref1 = student.examId.toUpperCase(); // เลขประจำตัวสอบ
  const ref2 = student.nationalId; // เลขประจำตัวประชาชน
  const data = billPaymentData(pay.billerId, ref1, ref2, pay.amount);

  // Code 128 stretched to the slip's 335 × 43 pt box (every module scales alike, so it still reads)
  const barcode = bwipjs
    .toSVG({ bcid: "code128", text: data.barcode, parse: true, height: 15, includetext: false })
    .replace("<svg ", '<svg preserveAspectRatio="none" width="100%" height="100%" ');
  const qr = bwipjs
    .toSVG({ bcid: "qrcode", text: data.barcode, parse: true })
    .replace("<svg ", '<svg width="100%" height="100%" ');

  // The same QR as a picture to save: on a phone, the bank app scans it from the photo library
  const qrPng = `data:image/png;base64,${(
    await bwipjs.toBuffer({ bcid: "qrcode", text: data.barcode, parse: true, scale: 8, paddingwidth: 4, paddingheight: 4, backgroundcolor: "FFFFFF" })
  ).toString("base64")}`;

  const amount = `${pay.amount.toLocaleString("th-TH", { maximumFractionDigits: 2 })} บาท`;
  const start = pay.start ? new Date(pay.start) : null;
  const end = pay.end ? new Date(pay.end) : null;
  const header = pay.header.length ? pay.header : defaultPaymentHeader(pay.academicYear);
  const program = pay.program || DEFAULT_PAYMENT_PROGRAM;
  const now = new Date();
  const notYet = start && now < start;
  const late = end && now > end;
  const printed = `พิมพ์วันที่ ${fmt(now, { day: "numeric", month: "short", year: "numeric" })} เวลา ${fmt(now, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })} น.`;

  // Title lines, centred in the band between the top rule and the next one
  const titleTop = (bandMid: number) => bandMid - header.length * 9.3 + 0.4;
  const heading = (dy: number) => (
    <>
      {header.map((line, i) => (
        <Text key={i} x={124} w={348} y={titleTop(78.6 + dy) + i * 18.6} align="center" bold>
          {line}
        </Text>
      ))}
      <Image
        src={withBasePath("/SCiUS_Logo.webp")}
        alt=""
        width={80}
        height={80}
        style={{ position: "absolute", left: PT(481.8), top: PT(32.6 + dy), width: PT(39.4), height: PT(39.9), objectFit: "contain" }}
      />
    </>
  );
  const details = (dy: number) => (
    <>
      <Text x={34.2} y={155.1 + dy} bold>ชื่อ - สกุล</Text>
      <Text x={144.6} y={155.1 + dy}>{name}</Text>
      <Text x={34.2} y={173.8 + dy} bold>เลขประจำตัวประชาชน</Text>
      <Text x={144.6} y={173.8 + dy}>{ref2}</Text>
      <Text x={34.2} y={192.4 + dy} bold>เลขประจำตัวสอบ</Text>
      <Text x={144.6} y={192.4 + dy}>{ref1}</Text>
      <Text x={34.2} y={211.0 + dy} bold>สมัครสอบเข้าโรงเรียน</Text>
      <Text x={144.6} y={211.0 + dy} w={418} lh={1.25}>{program}</Text>
    </>
  );
  const payBetween = start && end ? `กรุณาชำระเงินระหว่างวันที่ ${period(start, end)}` : "กรุณาชำระเงินภายในระยะเวลาที่กำหนด";

  return (
    <div>
      <style>{`
        @font-face { font-family: "THSarabunPSK"; src: url("${withBasePath("/fonts/THSarabunPSK/THSarabunPSK.ttf")}") format("truetype"); font-weight: 400; font-display: block; }
        @font-face { font-family: "THSarabunPSK"; src: url("${withBasePath("/fonts/THSarabunPSK/THSarabunPSK-Bold.ttf")}") format("truetype"); font-weight: 700; font-display: block; }
        @page { size: A4; margin: 0; }
        @media print { .paper-fit { zoom: 1 !important; } .paper-fit * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      `}</style>

      <div className="print:hidden">
        <BackLink />
        <h1 className="text-2xl font-bold text-stone-900 sm:text-[1.75rem]">ใบแจ้งชำระเงิน</h1>
        <p className="mt-1 mb-6 text-stone-500">ค่าสมัครสอบคัดเลือกรอบสอง ชำระผ่านแอปธนาคารใดก็ได้ที่รองรับ Cross Bank Bill Payment</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start xl:gap-10 print:block">
        <aside className="space-y-4 lg:sticky lg:top-24 print:hidden">
          {notYet && (
            <Banner tone="info" icon={<CalendarClock className="h-5 w-5" />} title="ยังไม่ถึงช่วงชำระเงิน">
              เริ่มชำระได้ {longDate(start)} เวลา {hhmm(start)} น.
            </Banner>
          )}
          {late && (
            <Banner tone="danger" icon={<AlertTriangle className="h-5 w-5" />} title="เลยกำหนดชำระแล้ว">
              หมดเขตเมื่อ {longDate(end)} เวลา {hhmm(end)} น. ติดต่อเจ้าหน้าที่โครงการ
            </Banner>
          )}

          {/* What to pay, and the code to pay it with */}
          <section aria-labelledby="pay-title" className="rounded-[1.75rem] bg-ci-blue-900 p-6 text-white">
            <h2 id="pay-title" className="text-sm text-white/60">ยอดที่ต้องชำระ</h2>
            <p className="mt-1 text-[2.5rem] font-bold leading-none tabular-nums">
              {pay.amount.toLocaleString("th-TH", { maximumFractionDigits: 2 })}
              <span className="ml-2 text-xl font-medium text-white/80">บาท</span>
            </p>
            {end && <p className="mt-3 text-white/80">ชำระภายใน {longDate(end)} เวลา {hhmm(end)} น.</p>}

            <div className="mx-auto mt-6 w-full max-w-60 rounded-2xl bg-white p-3">
              <div className="aspect-square" dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label="QR Code สำหรับชำระเงิน" />
            </div>
            <QrCardButton
              qrPng={qrPng}
              name={name}
              examId={ref1}
              amount={amount}
              deadline={end ? `${longDate(end)} ${hhmm(end)} น.` : null}
              fileName={`payment-qr-${ref1}.png`}
            />
            <p className="mt-3 text-center text-sm text-white/60">บันทึกรูปแล้วเลือกสแกนจากรูปภาพในแอปธนาคาร หรือส่งให้ผู้ปกครองชำระแทน</p>
          </section>

          {/* For typing in by hand */}
          <section aria-labelledby="refs-title" className={cn(panel, "p-5")}>
            <h2 id="refs-title" className="font-bold text-stone-900">ข้อมูลสำหรับกรอกเอง</h2>
            <p className="mt-1 text-sm text-stone-500">ถ้าแอปสแกนไม่ได้ ใช้เมนูจ่ายบิลแล้วกรอกตามนี้</p>
            <dl className="mt-4 space-y-3">
              {[
                { label: "Biller ID", value: pay.billerId },
                { label: "Ref 1 (เลขประจำตัวสอบ)", value: ref1 },
                { label: "Ref 2 (เลขประจำตัวประชาชน)", value: ref2 },
              ].map((r) => (
                <div key={r.label} className="flex items-center gap-3 rounded-2xl bg-stone-50 py-2 pl-4 pr-2">
                  <div className="min-w-0 flex-1">
                    <dt className="text-sm text-stone-500">{r.label}</dt>
                    <dd className="break-all font-bold tabular-nums tracking-wide text-stone-900 select-all">{r.value}</dd>
                  </div>
                  <CopyButton value={r.value} label={r.label} />
                </div>
              ))}
            </dl>
          </section>

          {/* After paying */}
          <section aria-labelledby="next-title" className={cn(panel, "p-5")}>
            <h2 id="next-title" className="font-bold text-stone-900">ชำระแล้ว ทำอะไรต่อ</h2>
            <p className="mt-1 text-stone-500">เก็บสลิปไว้ แล้วแนบในหัวข้อยืนยันสิทธิ์สอบรอบสองที่หน้าหลัก เจ้าหน้าที่จะตรวจจากสลิปนี้</p>
            <Link href="/student#round2" className={cn(quietButton, "mt-4 w-full")}>
              <Upload aria-hidden className="h-5 w-5" />
              ไปแนบสลิป
            </Link>
          </section>
        </aside>

        <section aria-labelledby="sheet-title" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div>
              <h2 id="sheet-title" className="font-bold text-stone-900">ใบแจ้งการชำระเงิน (A4)</h2>
              <p className="text-sm text-stone-500">พิมพ์ไปชำระที่ธนาคาร หรือบันทึกเป็น PDF</p>
            </div>
            <PrintButton className="w-full sm:w-auto" />
          </div>
          <div className="rounded-[1.75rem] bg-stone-200/70 p-3 sm:p-6 print:rounded-none print:bg-transparent print:p-0">
      <FitPaper>
        <article
          aria-label="ใบแจ้งการชำระเงิน"
          className="relative overflow-hidden bg-white text-black shadow-sm ring-1 ring-stone-200 print:shadow-none print:ring-0"
          style={{ width: PT(595.28), height: PT(841.89), fontFamily: '"THSarabunPSK", "TH Sarabun New", sans-serif' }}
        >
          {/* Frame and rules */}
          <VLine x={28.3} y0={28.3} y1={790.8} />
          <VLine x={566} y0={28.3} y1={790.8} />
          {[28.3, 127.9, 255.2, 354.9, 482.5, 521.8, 560.1, 789.8].map((y) => (
            <HLine key={y} y={y} />
          ))}
          <HLine y={502.2} x0={318.5} />
          <VLine x={318.5} y0={482.5} y1={561} />
          <VLine x={410.7} y0={482.5} y1={561} />

          {/* Part 1: kept by the applicant */}
          {heading(0)}
          <Text x={34.2} y={136.5} bold>{payBetween}</Text>
          <Text x={400} w={163.1} y={136.5} align="right" bold>ส่วนที่ 1 สำหรับผู้สมัคร</Text>
          {details(0)}

          {/* Part 2: for the bank */}
          {heading(226.8)}
          <Text x={34.2} y={363.7} bold>{payBetween}</Text>
          {pay.bankName && <Text x={400} w={163.1} y={363.7} align="right" bold>{pay.bankName}</Text>}
          {details(227.2)}

          <Text x={34.2} y={493.8} bold>ชื่อ - สกุล</Text>
          <Text x={87.9} y={493.6}>{name}</Text>
          <Text x={319.5} w={91.2} y={483.9} align="center">Ref No. 1</Text>
          <Text x={319.5} w={91.2} y={503.5} align="center">Ref No. 2</Text>
          <Text x={411.7} w={154.3} y={483.9} align="center">{ref1}</Text>
          <Text x={411.7} w={154.3} y={503.8} align="center">{ref2}</Text>
          <Text x={34.2} y={532.5}>ค่าสมัครสอบ</Text>
          <Text x={170} w={110} y={532.5} align="center">{amount}</Text>
          <Text x={319.5} w={91.2} y={532.5} align="center">จำนวนเงินรวมทั้งสิ้น</Text>
          <Text x={411.7} w={154.3} y={523.2} align="center">{amount}</Text>
          <Text x={411.7} w={154.3} y={541.8} align="center">({bahtText(pay.amount)})</Text>

          <div style={{ position: "absolute", left: PT(35.4), top: PT(565.4), width: PT(9.6), height: PT(9.6), border: "1.3pt solid #000" }} />
          <Text x={46.7} y={561.9}>
            &nbsp;ธนาคารอื่น ๆ ที่ให้บริการชำระบิล Biller ID : {pay.billerId}
            {pay.compCode && <> หรือชำระผ่านระบบ COMP CODE เลขที่ {pay.compCode}</>}
          </Text>

          <div style={{ position: "absolute", left: PT(64.7), top: PT(593.6), width: PT(335), height: PT(42.9) }} dangerouslySetInnerHTML={{ __html: barcode }} />
          <Text x={64.7} w={335} y={636.5} size={16} align="center">{data.text}</Text>
          <div style={{ position: "absolute", left: PT(476.1), top: PT(589.4), width: PT(68.4), height: PT(68.4) }} dangerouslySetInnerHTML={{ __html: qr }} />

          <Text x={34.2} y={659.8} bold>ช่องทางการชำระเงิน</Text>
          {/* Lines break where the bank's slip breaks them; all but each paragraph's last are justified */}
          {[
            ["1. ชำระเงินผ่าน Mobile Application ด้วยวิธีการสแกน QR Code หรือ ชำระที่ตู้ ATM ด้วยวิธีการสแกน Barcode จากใบแจ้งการชำระเงิน", true],
            ["ที่พิมพ์ออกมา หรือ ที่ปรากฏในหน้าจอคอมพิวเตอร์เท่านั้น โดยท่านสามารถตรวจสอบรายชื่อของธนาคารที่เข้าร่วมโครงการ Cross Bank", true],
            ["Bill Payment ได้ที่หน้าเว็บไซต์ของธนาคารแห่งประเทศไทย", false],
            [
              start && end
                ? `2. ระยะเวลาในการชำระเงินตั้งแต่วันที่ ${longDate(start)} เวลา ${hhmm(start)} น. ถึงวันที่ ${longDate(end)} เวลา ${hhmm(end)} น.`
                : "2. ชำระเงินภายในระยะเวลาที่โครงการกำหนด",
              true,
            ],
            ["หลังชำระเงินแล้ว กรุณาอัปโหลดสลิปโอนเงินหรือใบเสร็จจากธนาคารในระบบรับสมัคร หัวข้อ “ยืนยันสิทธิ์สอบรอบสอง”", false],
            ["*ค่าธรรมเนียมเป็นไปตามเงื่อนไขและข้อกำหนดของแต่ละธนาคาร/ผู้ให้บริการ", false],
          ].map(([line, justify], i) => (
            <div
              key={i}
              style={{
                position: "absolute", left: PT(34.2), top: PT(678.9 + i * 18.65), width: PT(530.5), fontSize: PT(14), lineHeight: 1.1,
                whiteSpace: "nowrap", textAlign: justify ? "justify" : "left", textAlignLast: justify ? "justify" : "left",
              }}
            >
              {line}
            </div>
          ))}

          <Text x={300} w={264.1} y={791.9} align="right">{printed}</Text>
        </article>
      </FitPaper>
          </div>
        </section>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/student" className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-full text-stone-500 hover:text-stone-900 print:hidden">
      <ArrowLeft aria-hidden className="h-4 w-4" />
      หน้าหลัก
    </Link>
  );
}
