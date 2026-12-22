"use client";

import { withBasePath } from "@/lib/base-path";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import {
  Activity, BadgeCheck, Globe, GraduationCap, House, LogOut, Menu, ReceiptText, UserRound, X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = { href: string; label: string; short: string; icon: typeof House; badge?: boolean };

/** First letter of the first name; Thai leading vowels (เ แ โ ใ ไ) take the consonant after them too. */
const initial = (name: string) => (/^[เแโใไ]/.test(name) ? name.slice(0, 2) : name.slice(0, 1));

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500";
const floating = "bg-white/90 ring-1 ring-stone-200/80 shadow-[0_8px_24px_-12px_rgba(34,41,79,0.25)] backdrop-blur-md";

/**
 * The student area's navigation.
 * Phones and tablets: a slim bar on top, and a floating tab bar at the bottom within thumb reach,
 * with a round button beside it that opens the menu as a sheet.
 * Desktop: one floating bar on top with the tabs in it; the menu drops down from the avatar.
 */
export function StudentNav({
  name, firstName, examId, showEnrollment, profileMissing,
}: {
  name: string;
  /** For the avatar letter (the full name starts with a prefix such as นาย). */
  firstName: string;
  examId: string | null;
  showEnrollment: boolean;
  /** Required profile fields still empty: shown as a dot on the tab. */
  profileMissing: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const tabs: Tab[] = [
    { href: "/student", label: "หน้าหลัก", short: "หน้าหลัก", icon: House },
    { href: "/student/profile", label: "ข้อมูลส่วนตัว", short: "ข้อมูล", icon: UserRound, badge: profileMissing > 0 },
    { href: "/student/status", label: "ติดตามสถานะ", short: "สถานะ", icon: Activity },
    ...(showEnrollment ? [{ href: "/student/enrollment", label: "รายงานตัว", short: "รายงานตัว", icon: GraduationCap }] : []),
  ];
  const isActive = (href: string) => pathname === href;

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);
  const avatar = (size: string) => (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-ci-blue-900 font-bold text-white", size)}>
      {initial(firstName)}
    </span>
  );

  return (
    <>
      {/* Top bar */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Link href="/student" className={cn("flex h-12 min-w-0 items-center gap-2.5 rounded-full pl-1.5 pr-5", floating, ring)}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-stone-200">
              <Image src={withBasePath("/SCiUS_Logo.webp")} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold text-stone-900">โครงการ วมว. - ม.ทักษิณ</span>
              <span className="block truncate text-xs text-stone-500">คู่ศูนย์โรงเรียนป่าพะยอมพิทยาคม</span>
            </span>
          </Link>

          <nav aria-label="เมนูหลัก" className={cn("hidden h-12 items-center gap-1 rounded-full p-1 lg:flex", floating)}>
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                aria-current={isActive(t.href) ? "page" : undefined}
                className={cn(
                  "relative flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors",
                  ring,
                  isActive(t.href) ? "bg-ci-blue-900 text-white" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
                )}
              >
                <t.icon aria-hidden className="h-4 w-4" />
                {t.label}
                {t.badge && <span aria-label="ยังกรอกไม่ครบ" className="h-2 w-2 rounded-full bg-ci-yellow-400" />}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="student-menu"
            aria-label="เมนูบัญชี"
            className={cn("flex h-12 items-center gap-2 rounded-full p-1.5 lg:pr-4", floating, ring)}
          >
            {avatar("h-9 w-9 text-sm")}
            <span className="hidden max-w-40 truncate text-sm font-bold text-stone-800 lg:block">{name}</span>
          </button>
        </div>
      </header>

      {/* Bottom tab bar: phones and tablets */}
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:hidden print:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <nav
            aria-label="เมนูหลัก"
            className={cn("grid h-16 flex-1 gap-1 rounded-full p-1.5", floating)}
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          >
            {tabs.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                onClick={close}
                aria-current={isActive(t.href) ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-full text-xs transition-colors",
                  ring,
                  isActive(t.href) ? "bg-ci-blue-900 font-bold text-white" : "text-stone-500 hover:text-stone-900",
                )}
              >
                <span className="relative">
                  <t.icon aria-hidden className="h-5 w-5" />
                  {t.badge && (
                    <span aria-label="ยังกรอกไม่ครบ" className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-ci-yellow-400 ring-2 ring-white" />
                  )}
                </span>
                {t.short}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="student-menu"
            className={cn(
              "flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs transition-colors",
              ring,
              open ? "bg-ci-blue-900 font-bold text-white shadow-lg" : cn(floating, "text-stone-600"),
            )}
          >
            {open ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
            {open ? "ปิด" : "เมนู"}
          </button>
        </div>
      </div>

      {/* Menu: a sheet above the tab bar on phones, a dropdown under the avatar on desktop */}
      {open && (
        <>
          <button
            type="button"
            aria-label="ปิดเมนู"
            tabIndex={-1}
            onClick={close}
            className="fixed inset-0 z-30 cursor-default bg-stone-900/20 backdrop-blur-[2px] lg:bg-transparent lg:backdrop-blur-none print:hidden"
          />
          <div
            id="student-menu"
            ref={sheet}
            role="dialog"
            aria-label="เมนู"
            className={cn(
              "fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl origin-bottom rounded-[1.75rem] bg-white p-4 shadow-2xl ring-1 ring-stone-200 motion-safe:animate-[menu-in_180ms_ease-out] sm:inset-x-6 print:hidden",
              "lg:inset-x-auto lg:bottom-auto lg:right-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:top-[4.75rem] lg:w-[22rem] lg:origin-top-right",
            )}
          >
            <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3">
              {avatar("h-11 w-11")}
              <div className="min-w-0">
                <p className="truncate font-bold text-stone-900">{name}</p>
                <p className="text-sm text-stone-500">{examId ? `เลขประจำตัวสอบ ${examId}` : "ยังไม่มีเลขประจำตัวสอบ"}</p>
              </div>
            </div>

            <MenuGroup title="สอบรอบสอง">
              <MenuTile href="/student#round2" icon={BadgeCheck} onClick={close}>ยืนยันสิทธิ์</MenuTile>
              <MenuTile href="/student/invoice" icon={ReceiptText} onClick={close}>ใบแจ้งชำระเงิน</MenuTile>
            </MenuGroup>

            <MenuGroup title="อื่น ๆ">
              <MenuTile href="/" icon={Globe} onClick={close}>เว็บไซต์โครงการ</MenuTile>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: withBasePath("/login") })}
                className={cn("flex h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-ci-orange-50 px-2 text-center text-sm font-bold text-ci-orange-700 transition-colors hover:bg-ci-orange-100", ring)}
              >
                <LogOut aria-hidden className="h-5 w-5" />
                ออกจากระบบ
              </button>
            </MenuGroup>
          </div>
        </>
      )}
    </>
  );
}

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="px-1 text-sm text-stone-500">{title}</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">{children}</div>
    </section>
  );
}

function MenuTile({ href, icon: Icon, onClick, children }: { href: string; icon: typeof House; onClick: () => void; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn("flex h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-stone-50 px-2 text-center text-sm font-bold text-stone-800 transition-colors hover:bg-stone-100", ring)}
    >
      <Icon aria-hidden className="h-5 w-5 text-ci-blue-700" />
      {children}
    </Link>
  );
}
