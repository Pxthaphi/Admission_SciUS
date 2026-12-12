import ExcelJS from "exceljs";
import { THAI_PROVINCES } from "@/lib/provinces";

/* Reading admin bulk-import files (.xlsx / .csv) and writing their templates.
   Server-only: used by the /import API routes. */

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;

export type SheetColumn = {
  key: string;
  /** Header as written in the template. */
  header: string;
  /** Other headers accepted for this column. */
  aliases?: string[];
  required?: boolean;
  /** Stored as text in the template so Excel keeps leading zeros and long digit runs. */
  text?: boolean;
  width?: number;
  /** One line for the template's instructions sheet. */
  note?: string;
};

export type SheetRow = { rowNo: number; cells: Record<string, string> };

/** One previewed line, as the import modal shows it. */
export type ImportRowResult = {
  rowNo: number;
  label: string;
  sub?: string;
  action: "create" | "update" | "unchanged" | "skip" | "error";
  errors: string[];
};

export class ImportFileError extends Error {}

const normHeader = (h: string) => h.replace(/[\s*_\-().]/g, "").toLowerCase();

/** Text of an ExcelJS cell, whatever kind of value it holds. */
function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    // Date-only cells come back as UTC midnight
    return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, "0")}-${String(v.getUTCDate()).padStart(2, "0")}`;
  }
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("text" in v) return String(v.text);
    if ("error" in v) return "";
    return "";
  }
  return String(v);
}

/** RFC 4180-ish CSV: quoted fields, doubled quotes, CRLF or LF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** CSV saved by Thai Excel is often Windows-874, not UTF-8. */
function decodeCsv(buf: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-874").decode(buf);
  }
}

/**
 * Read the first sheet of an uploaded file. Row 1 holds the headers; each header is matched
 * to a column by its name or an alias. Blank rows are dropped. Throws ImportFileError with a
 * message for the admin when the file cannot be used.
 */
export async function readSheet(file: File, columns: SheetColumn[]): Promise<SheetRow[]> {
  if (file.size === 0) throw new ImportFileError("ไฟล์ว่างเปล่า");
  if (file.size > MAX_IMPORT_BYTES) throw new ImportFileError("ไฟล์ใหญ่เกิน 5 MB");

  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  let grid: string[][];

  if (name.endsWith(".csv")) {
    grid = parseCsv(decodeCsv(buf));
  } else if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
    } catch {
      throw new ImportFileError("อ่านไฟล์ Excel ไม่ได้ กรุณาบันทึกเป็น .xlsx แล้วลองใหม่");
    }
    const ws = wb.worksheets[0];
    if (!ws) throw new ImportFileError("ไม่พบชีตในไฟล์");
    grid = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      const values: string[] = [];
      for (let c = 1; c <= ws.columnCount; c++) values.push(cellText(row.getCell(c).value));
      grid[n - 1] = values;
    });
    for (let i = 0; i < grid.length; i++) grid[i] ??= [];
  } else {
    throw new ImportFileError("รองรับเฉพาะไฟล์ .xlsx และ .csv");
  }

  const header = (grid[0] ?? []).map((h) => normHeader(h));
  const index: Record<string, number> = {};
  for (const col of columns) {
    const names = [col.header, ...(col.aliases ?? [])].map(normHeader);
    const at = header.findIndex((h) => h && names.includes(h));
    if (at >= 0) index[col.key] = at;
  }
  const missing = columns.filter((c) => c.required && index[c.key] === undefined);
  if (missing.length) {
    throw new ImportFileError(`ไม่พบคอลัมน์: ${missing.map((c) => c.header).join(", ")} (แถวแรกต้องเป็นหัวตาราง ดูได้จาก template)`);
  }

  const rows: SheetRow[] = [];
  for (let r = 1; r < grid.length; r++) {
    const cells: Record<string, string> = {};
    let any = false;
    for (const col of columns) {
      const at = index[col.key];
      const v = at === undefined ? "" : (grid[r][at] ?? "").trim();
      cells[col.key] = v;
      if (v) any = true;
    }
    if (any) rows.push({ rowNo: r + 1, cells });
  }
  if (rows.length === 0) throw new ImportFileError("ไม่พบข้อมูลในไฟล์ (นอกจากหัวตาราง)");
  if (rows.length > MAX_IMPORT_ROWS) throw new ImportFileError(`นำเข้าได้ครั้งละไม่เกิน ${MAX_IMPORT_ROWS.toLocaleString("th-TH")} แถว`);
  return rows;
}

/** A template workbook: the header row, optional rows, and an instructions sheet. */
export async function buildTemplate(opts: {
  sheetName: string;
  columns: SheetColumn[];
  rows?: Record<string, string>[];
  notes?: string[];
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SCiUS Admission System";
  const ws = wb.addWorksheet(opts.sheetName, { views: [{ state: "frozen", ySplit: 1 }] });

  ws.columns = opts.columns.map((c) => ({
    header: c.required ? `${c.header} *` : c.header,
    key: c.key,
    width: c.width ?? 18,
    style: c.text ? { numFmt: "@" } : {},
  }));
  const head = ws.getRow(1);
  head.height = 24;
  head.eachCell((cell, n) => {
    const required = opts.columns[n - 1]?.required;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: required ? "FF1E3A5F" : "FF64748B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  for (const r of opts.rows ?? []) ws.addRow(r);
  // Keep text formatting on the empty rows below too, for pasted data. The bound is fixed up
  // front: touching a row grows ws.rowCount, so reading it in the loop condition never ends.
  const lastRow = ws.rowCount + 300;
  for (let n = 2; n <= lastRow; n++) {
    opts.columns.forEach((c, i) => {
      if (c.text) ws.getRow(n).getCell(i + 1).numFmt = "@";
    });
  }

  const help = wb.addWorksheet("คำอธิบาย");
  help.getColumn(1).width = 100;
  const lines = [
    "วิธีใช้",
    "• กรอกข้อมูลในชีตแรก ห้ามแก้ชื่อหัวตาราง (แถวที่ 1) เรียงคอลัมน์สลับกันได้",
    "• คอลัมน์ที่มี * ต้องกรอก ส่วนคอลัมน์อื่นเว้นว่างได้",
    "• บันทึกเป็น .xlsx หรือ .csv (UTF-8) แล้วอัปโหลดในหน้าระบบ ระบบจะแสดงตัวอย่างให้ตรวจก่อนบันทึก",
    "",
    "คอลัมน์",
    ...opts.columns.map((c) => `• ${c.header}${c.required ? " (ต้องกรอก)" : ""}${c.note ? ` — ${c.note}` : ""}`),
    ...(opts.notes?.length ? ["", "หมายเหตุ", ...opts.notes.map((n) => `• ${n}`)] : []),
  ];
  lines.forEach((l, i) => {
    const cell = help.getCell(i + 1, 1);
    cell.value = l;
    if (l === "วิธีใช้" || l === "คอลัมน์" || l === "หมายเหตุ") cell.font = { bold: true, size: 12 };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function xlsxResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}

/* ===== Value parsers: each returns the clean value, or throws a message for the row ===== */

export const digits = (s: string) => s.replace(/\D/g, "");

/** Thai mobile/landline. Excel drops the leading 0 of numbers, so 8-9 digits get it back. */
export function parsePhone(s: string): string | null {
  if (!s) return null;
  let d = digits(s);
  if ((d.length === 8 || d.length === 9) && !d.startsWith("0")) d = `0${d}`;
  if (!/^0\d{8,9}$/.test(d)) throw new Error(`เบอร์โทร "${s}" ไม่ถูกต้อง`);
  return d;
}

export function parseEmail(s: string): string | null {
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Error(`อีเมล "${s}" ไม่ถูกต้อง`);
  return s;
}

/** yyyy-mm-dd, or dd/mm/yyyy (also - or .) in ค.ศ. or พ.ศ. Returns yyyy-mm-dd. */
export function parseDate(s: string): string | null {
  if (!s) return null;
  let y: number, m: number, d: number;
  let mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (mt) [y, m, d] = [+mt[1], +mt[2], +mt[3]];
  else if ((mt = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/))) [d, m, y] = [+mt[1], +mt[2], +mt[3]];
  else throw new Error(`วันเกิด "${s}" ไม่ถูกต้อง (ใช้ วว/ดด/ปปปป)`);
  if (y > 2400) y -= 543;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d || y < 1950 || dt > new Date()) {
    throw new Error(`วันเกิด "${s}" ไม่ถูกต้อง`);
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const PREFIXES: Record<string, string> = {
  "นาย": "นาย", "นางสาว": "นางสาว", "น.ส.": "นางสาว", "นส.": "นางสาว",
  "เด็กชาย": "เด็กชาย", "ด.ช.": "เด็กชาย", "ดช.": "เด็กชาย",
  "เด็กหญิง": "เด็กหญิง", "ด.ญ.": "เด็กหญิง", "ดญ.": "เด็กหญิง",
};

export function parsePrefix(s: string): string | null {
  if (!s) return null;
  const p = PREFIXES[s.replace(/\s/g, "")];
  if (!p) throw new Error(`คำนำหน้า "${s}" ไม่รองรับ (นาย, นางสาว, เด็กชาย, เด็กหญิง)`);
  return p;
}

export function parseProvince(s: string): string | null {
  if (!s) return null;
  const t = s.replace(/^(จังหวัด|จ\.)\s*/, "").trim();
  if (/^(กรุงเทพ|กทม)/.test(t)) return "กรุงเทพมหานคร";
  if ((THAI_PROVINCES as readonly string[]).includes(t)) return t;
  throw new Error(`จังหวัด "${s}" ไม่พบในรายชื่อจังหวัด`);
}
