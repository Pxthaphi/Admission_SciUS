"use client";

import Image from "next/image";
import { Landmark } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { withBasePath } from "@/lib/base-path";
import { cardTheme, contrast, findBank, type Bank } from "@/lib/banks";

/** The bank's icon, or its short name on white when there is no logo file. */
export function BankLogo({ bank, size = 44 }: { bank: Bank | null; size?: number }) {
  const box = { width: size, height: size };
  if (bank?.logo) {
    return (
      <Image
        src={withBasePath(bank.logo)}
        alt=""
        width={size}
        height={size}
        style={box}
        className="shrink-0 rounded-full object-cover shadow-sm ring-2 ring-white/70"
      />
    );
  }
  // Brand colour as text where it reads on white (not Krungsri's yellow)
  const ink = bank && contrast(bank.color, "#FFFFFF") >= 3 ? bank.color : "#1C1917";
  return (
    <span
      aria-hidden
      style={{ ...box, color: ink, fontSize: Math.max(9, size * 0.24) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-white font-black tracking-tight shadow-sm ring-2 ring-white/70"
    >
      {bank ? bank.id : <Landmark className="h-1/2 w-1/2" />}
    </span>
  );
}

const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * The account a student transfers the fee to, drawn as a card in the bank's colours: bank and
 * branch at the top, the amount to send, then the account number (copyable) and the name.
 */
export function BankTransferCard({
  bank: bankValue, branch, accountNo, accountName, amount,
}: {
  /** Bank id from the list, or an older free-text name. */
  bank: string;
  branch?: string;
  accountNo: string;
  accountName: string;
  /** Baht to transfer; the row is left out when it is not set. */
  amount?: number;
}) {
  const bank = findBank(bankValue);
  const theme = cardTheme(bank);
  const light = theme.ink === "#FFFFFF";
  const sub = [bank?.en, branch && `สาขา${branch.replace(/^สาขา\s*/, "")}`].filter(Boolean).join(" · ");
  const muted = light ? "text-white/75" : "text-stone-900/70";

  return (
    <div
      className="relative isolate overflow-hidden rounded-3xl p-5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.55)] sm:p-6"
      style={{
        color: theme.ink,
        background: `radial-gradient(120% 90% at 100% 0%, ${theme.glow}${light ? "99" : "55"} 0%, transparent 55%), linear-gradient(135deg, ${theme.bg} 0%, ${theme.deep} 100%)`,
      }}
    >
      {/* Rings in the corner, as on the banks' own cards */}
      <span aria-hidden className={`absolute -bottom-24 -right-16 -z-10 h-64 w-64 rounded-full border-[28px] ${light ? "border-white/[0.07]" : "border-black/[0.05]"}`} />
      <span aria-hidden className={`absolute -bottom-10 right-16 -z-10 h-32 w-32 rounded-full ${light ? "bg-white/[0.06]" : "bg-black/[0.04]"}`} />

      <div className="flex items-center gap-3">
        <BankLogo bank={bank} size={48} />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold leading-tight">{bank?.th ?? (bankValue || "ธนาคาร")}</p>
          {sub && <p className={`text-sm leading-snug ${muted}`}>{sub}</p>}
        </div>
      </div>

      {amount ? (
        <div className="mt-6">
          <p className={`text-sm ${muted}`}>ยอดที่ต้องโอน</p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <span className="text-4xl font-bold tabular-nums tracking-tight">{baht(amount)}</span>
            <span className="text-lg font-bold">บาท</span>
          </p>
        </div>
      ) : null}

      <div className={`mt-5 rounded-2xl p-4 ${light ? "bg-white/[0.12] ring-1 ring-white/15" : "bg-white/55 ring-1 ring-black/5"}`}>
        <p className={`text-sm ${muted}`}>เลขบัญชี</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="font-mono text-2xl font-bold tabular-nums tracking-wider sm:text-[1.7rem]">{accountNo || "–"}</span>
          {accountNo && (
            <CopyButton
              value={accountNo.replace(/\D/g, "")}
              label="เลขบัญชี"
              className={light ? "bg-white/20 text-white hover:bg-white/30" : "bg-stone-900/10 text-stone-900 hover:bg-stone-900/15"}
            />
          )}
        </div>
        <p className={`mt-3 text-sm ${muted}`}>ชื่อบัญชี</p>
        <p className="mt-0.5 font-bold">{accountName || "–"}</p>
      </div>
    </div>
  );
}
