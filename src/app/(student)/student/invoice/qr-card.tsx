"use client";

import { withBasePath } from "@/lib/base-path";
import { useState } from "react";
import { Sheet } from "@/components/student/sheet";
import { Download, Loader2, Share2, X } from "lucide-react";
import { toast } from "sonner";

type CardData = {
  /** The payment QR as a PNG data URL (white quiet zone included). */
  qrPng: string;
  name: string;
  examId: string;
  amount: string;
  deadline: string | null;
  fileName: string;
};

const W = 1080;
const H = 1350; // 4:5, the shape phones show best in the photo library
const FONT = '"LINE Seed Sans TH", "Noto Sans Thai", sans-serif';
const C = {
  blue950: "#161a33",
  blue900: "#22294f",
  blue700: "#374387",
  blue400: "#6e7bc6",
  green: "#26a862",
  yellow: "#f4bd25",
  orange: "#ef5422",
  stone500: "#78716c",
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Largest size (down to `min`) at which `text` fits `maxWidth`. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number, min = 22) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

/**
 * The payment QR as a card worth keeping or forwarding (often to the parent who pays):
 * project colours, logo, who it is for, how much and by when. The QR itself stays dark on white
 * with its quiet zone, so bank apps read it as reliably as the printed slip.
 */
async function drawCard(d: CardData): Promise<Blob> {
  await Promise.all([400, 700, 800].map((w) => document.fonts.load(`${w} 40px "LINE Seed Sans TH"`, "กขค")));
  const [qr, logo] = await Promise.all([loadImage(d.qrPng), loadImage(withBasePath("/SCiUS_Logo.webp"))]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background: deep blue, lighter at the top, with soft glows in the project colours
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.blue700);
  bg.addColorStop(0.55, C.blue900);
  bg.addColorStop(1, C.blue950);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };
  glow(980, 120, 420, C.green, 0.25);
  glow(60, 980, 460, C.blue400, 0.3);
  glow(120, 140, 300, C.yellow, 0.14);

  // Confetti in the four logo colours, kept to the margins
  const bits: [number, number, number, number, number, string][] = [
    [96, 300, 34, 16, -20, C.yellow], [170, 520, 26, 12, 30, C.green], [70, 700, 30, 14, 12, C.orange],
    [150, 880, 22, 11, -35, C.blue400], [960, 330, 34, 15, 25, C.orange], [1010, 560, 26, 12, -15, C.yellow],
    [930, 760, 30, 14, 40, C.green], [1000, 930, 22, 11, -25, C.blue400], [250, 90, 24, 11, 15, C.green],
    [820, 70, 28, 13, -30, C.yellow],
  ];
  for (const [x, y, w, h, rot, color] of bits) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.restore();
  }

  // Logo
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(W / 2, 118, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(logo, W / 2 - 46, 118 - 46, 92, 92);

  // Pill and headline
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 32px ${FONT}`;
  const pill = "ค่าสมัครสอบคัดเลือก ม.4 รอบสอง";
  const pw = ctx.measureText(pill).width + 64;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - pw / 2, 214, pw, 62, 31);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(pill, W / 2, 246);
  ctx.font = `800 76px ${FONT}`;
  ctx.fillText("สแกนจ่ายได้เลย", W / 2, 340);

  // QR on a white card; nearest-neighbour so every module stays sharp
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(260, 400, 560, 560, 44);
  ctx.fill();
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 290, 430, 500, 500);
  ctx.imageSmoothingEnabled = true;

  // Who, how much, by when
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(140, 1000, 800, d.deadline ? 248 : 196, 36);
  ctx.fill();
  const rows: [string, string, string?][] = [
    ["ชื่อ - สกุล", d.name],
    ["เลขประจำตัวสอบ", d.examId],
    ["ยอดชำระ", d.amount, C.green],
    ...(d.deadline ? [["ชำระภายใน", d.deadline] as [string, string]] : []),
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 1052 + i * 50;
    ctx.textAlign = "left";
    ctx.font = `400 30px ${FONT}`;
    ctx.fillStyle = C.stone500;
    ctx.fillText(label, 184, y);
    const labelW = 210;
    ctx.textAlign = "right";
    fit(ctx, value, 700, 32, 800 - 88 - labelW);
    ctx.fillStyle = color === C.green ? "#017a38" : C.blue900;
    ctx.fillText(value, 896, y);
  });

  // Footer and the logo's colour stripe
  ctx.textAlign = "center";
  ctx.font = `400 28px ${FONT}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("โครงการ วมว. มหาวิทยาลัยทักษิณ", W / 2, d.deadline ? 1296 : 1262);
  [C.green, C.yellow, C.orange, C.blue400].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect((W / 4) * i, H - 16, W / 4, 16);
  });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

/** Makes the card, then shows it with the ways to keep it that work on this device. */
export function QrCardButton(props: CardData) {
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  const [touch, setTouch] = useState(false);

  const open = async () => {
    setBusy(true);
    try {
      const blob = await drawCard(props);
      setTouch(window.matchMedia("(pointer: coarse)").matches);
      setCard({ url: URL.createObjectURL(blob), file: new File([blob], props.fileName, { type: "image/png" }) });
    } catch {
      toast.error("สร้างรูปไม่สำเร็จ ลองอีกครั้ง");
    }
    setBusy(false);
  };

  // After the sheet has slid away
  const finish = () => {
    if (card) URL.revokeObjectURL(card.url);
    setCard(null);
  };

  const download = () => {
    if (!card) return;
    const a = document.createElement("a");
    a.href = card.url;
    a.download = props.fileName;
    a.click();
  };

  const canShare = touch && card && typeof navigator.canShare === "function" && navigator.canShare({ files: [card.file] });
  const share = async () => {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], title: "QR ชำระค่าสมัครสอบ" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") download();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-6 font-bold text-ci-blue-900 transition-colors hover:bg-ci-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-70"
      >
        {busy ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <Download aria-hidden className="h-5 w-5" />}
        บันทึกรูป QR Code
      </button>

      {card && (
        <Sheet labelledBy="qr-card-title" onClosed={finish}>
          {(close) => (
            <>
              <div className="flex items-center justify-between gap-3 px-1 pb-3">
                <h2 id="qr-card-title" className="font-bold text-stone-900">รูป QR สำหรับชำระเงิน</h2>
                <button
                  type="button"
                  autoFocus
                  onClick={close}
                  aria-label="ปิด"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500"
                >
                  <X aria-hidden className="h-5 w-5" />
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- a generated blob, not an optimisable asset */}
              <img src={card.url} alt="QR Code สำหรับชำระค่าสมัครสอบ พร้อมชื่อ เลขประจำตัวสอบ และยอดชำระ" className="min-h-0 w-full rounded-2xl object-contain" />
              {touch && <p className="mt-3 text-center text-sm text-stone-500">กดค้างที่รูปเพื่อบันทึกลงอัลบั้มได้เช่นกัน</p>}
              <div className="mt-4 grid gap-2">
                {canShare && (
                  <button
                    type="button"
                    onClick={share}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ci-green-700 px-6 font-bold text-white hover:bg-ci-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500"
                  >
                    <Share2 aria-hidden className="h-5 w-5" />
                    บันทึก หรือส่งให้ผู้ปกครอง
                  </button>
                )}
                <button
                  type="button"
                  onClick={download}
                  className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500 ${
                    canShare ? "bg-stone-100 text-stone-700 hover:bg-stone-200" : "bg-ci-green-700 text-white hover:bg-ci-green-800"
                  }`}
                >
                  <Download aria-hidden className="h-5 w-5" />
                  ดาวน์โหลดรูป
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
