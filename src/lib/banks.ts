/**
 * Thai banks for the fee transfer: name, Bank of Thailand code and brand colour.
 * Colours follow the banks' own branding (Krungthai sampled from its logo artwork).
 * A bank with `logo` has an icon in public/banks/; the others show their short name as a badge.
 * To add a logo: put a square PNG at public/banks/<id>.png and set `logo` here.
 */
export type Bank = {
  id: string;
  /** Bank of Thailand bank code. */
  code: string;
  th: string;
  en: string;
  color: string;
  logo?: string;
};

export const BANKS: Bank[] = [
  { id: "KTB", code: "006", th: "ธนาคารกรุงไทย", en: "Krungthai Bank", color: "#00A9E9", logo: "/banks/KTB.png" },
  { id: "BBL", code: "002", th: "ธนาคารกรุงเทพ", en: "Bangkok Bank", color: "#1E4598" },
  { id: "KBANK", code: "004", th: "ธนาคารกสิกรไทย", en: "Kasikornbank", color: "#138F2D" },
  { id: "SCB", code: "014", th: "ธนาคารไทยพาณิชย์", en: "Siam Commercial Bank", color: "#4E2E7F" },
  { id: "BAY", code: "025", th: "ธนาคารกรุงศรีอยุธยา", en: "Krungsri", color: "#FEC43B" },
  { id: "TTB", code: "011", th: "ธนาคารทหารไทยธนชาต", en: "TMBThanachart Bank", color: "#0050F0" },
  { id: "GSB", code: "030", th: "ธนาคารออมสิน", en: "Government Savings Bank", color: "#EB198D" },
  { id: "BAAC", code: "034", th: "ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร", en: "BAAC", color: "#4B9B1D" },
  { id: "GHB", code: "033", th: "ธนาคารอาคารสงเคราะห์", en: "GH Bank", color: "#F57D23" },
  { id: "UOB", code: "024", th: "ธนาคารยูโอบี", en: "UOB", color: "#0B3979" },
  { id: "CIMB", code: "022", th: "ธนาคารซีไอเอ็มบี ไทย", en: "CIMB Thai", color: "#7E2F36" },
  { id: "KKP", code: "069", th: "ธนาคารเกียรตินาคินภัทร", en: "Kiatnakin Phatra Bank", color: "#199CC5" },
  { id: "TISCO", code: "067", th: "ธนาคารทิสโก้", en: "TISCO Bank", color: "#12549F" },
  { id: "LHB", code: "073", th: "ธนาคารแลนด์ แอนด์ เฮ้าส์", en: "LH Bank", color: "#6D6E71" },
  { id: "TCRB", code: "071", th: "ธนาคารไทยเครดิต", en: "Thai Credit Bank", color: "#0A4AB3" },
  { id: "ICBC", code: "070", th: "ธนาคารไอซีบีซี (ไทย)", en: "ICBC (Thai)", color: "#C50F1C" },
  { id: "IBANK", code: "066", th: "ธนาคารอิสลามแห่งประเทศไทย", en: "Islamic Bank of Thailand", color: "#184615" },
  { id: "CITI", code: "017", th: "ธนาคารซิตี้แบงก์", en: "Citibank", color: "#1583C7" },
  { id: "HSBC", code: "031", th: "ธนาคารเอชเอสบีซี", en: "HSBC", color: "#E8141F" },
];

/**
 * The bank a stored value names: its id, or (for values typed before the list existed, such as
 * "ธนาคารกรุงไทย สาขา...") the bank whose Thai name it starts with.
 */
export function findBank(value: string | null | undefined): Bank | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  const upper = v.toUpperCase();
  return (
    BANKS.find((b) => b.id === upper) ??
    BANKS.find((b) => v.startsWith(b.th) || v.startsWith(b.th.replace(/^ธนาคาร/, ""))) ??
    null
  );
}

/* WCAG contrast, to pick readable text on a brand colour. */
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const INK = "#1C1917"; // stone-900

/** White or near-black, whichever reads better on the colour. */
export const textOn = (bg: string) => (contrast("#FFFFFF", bg) >= contrast(INK, bg) ? "#FFFFFF" : INK);

/** Mix a colour toward black by t (0..1). */
function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - t)));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/**
 * Colours for the transfer card. White text wherever it can read (4.5:1): on the brand colour
 * itself, or on a deeper shade of it, with the true brand colour kept as the glow. Very light
 * brands (Krungsri's yellow) keep their colour with dark text.
 */
export function cardTheme(bank: Bank | null) {
  const brand = bank?.color ?? "#44403C";
  if (contrast("#FFFFFF", brand) >= 4.5) return { bg: brand, deep: shade(brand, 0.25), glow: brand, ink: "#FFFFFF" };
  if (contrast(INK, brand) >= 9) return { bg: brand, deep: shade(brand, 0.08), glow: "#FFFFFF", ink: INK };
  let t = 0.05;
  while (contrast("#FFFFFF", shade(brand, t)) < 4.5 && t < 0.9) t += 0.05;
  return { bg: shade(brand, t), deep: shade(brand, t + 0.2), glow: brand, ink: "#FFFFFF" };
}
