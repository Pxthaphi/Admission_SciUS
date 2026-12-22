"use client";

import { withBasePath } from "@/lib/base-path";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard, Users, FileCheck, ShieldCheck,
  DoorOpen, Trophy, GraduationCap, LogOut, Menu, X, ScrollText, ReceiptText,
} from "lucide-react";
import { cn } from "@/lib/utils";

type MenuItem = {
  href: string;
  label: string;
  /** Label under the icon in the phone tab bar and menu sheet. */
  short: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** In the phone tab bar; the rest are in the menu sheet. */
  tab?: boolean;
  superAdminOnly?: boolean;
  hideForViewer?: boolean;
};

const menuItems: MenuItem[] = [
  { href: "/admin/dashboard", label: "แดชบอร์ด", short: "แดชบอร์ด", icon: LayoutDashboard, tab: true },
  { href: "/admin/users", label: "จัดการผู้ใช้งาน", short: "ผู้ใช้งาน", icon: Users },
  { href: "/admin/documents", label: "ตรวจสอบเอกสาร", short: "เอกสาร", icon: FileCheck, tab: true },
  { href: "/admin/eligibility", label: "จัดการสิทธิ์สอบ", short: "สิทธิ์สอบ", icon: ShieldCheck, tab: true },
  { href: "/admin/exam-rooms", label: "จัดการห้องสอบ", short: "ห้องสอบ", icon: DoorOpen, tab: true },
  { href: "/admin/results", label: "ผลการสอบคัดเลือก", short: "ผลสอบ", icon: Trophy },
  { href: "/admin/enrollment", label: "รายงานตัว/มอบตัว", short: "รายงานตัว", icon: GraduationCap },
  { href: "/admin/payment", label: "ตั้งค่าการชำระเงิน", short: "ตั้งค่าชำระเงิน", icon: ReceiptText, hideForViewer: true },
  { href: "/admin/audit-logs", label: "ประวัติการใช้งาน", short: "ประวัติ", icon: ScrollText, superAdminOnly: true },
];

const roleLabel: Record<string, string> = { SUPER_ADMIN: "Super Admin", ADMIN: "Admin", VIEWER: "Viewer" };

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d62ff]";
const floating = "bg-white/90 ring-1 ring-stone-200/80 shadow-[0_8px_24px_-12px_rgba(28,25,23,0.25)] backdrop-blur-md";
/** The same black, softly lit pill as the active sidebar link. */
const activePill = "bg-black font-bold text-white shadow-[inset_0_0_6px_4px_rgb(255_255_255/0.25),inset_0_-3px_5px_1px_rgb(255_255_255/0.1)]";

function useAdminMenu() {
  const { data: session } = useSession();
  const user = session?.user as { name?: string; adminRole?: string } | undefined;
  const role = user?.adminRole;
  const items = menuItems.filter(
    (item) => (!item.superAdminOnly || role === "SUPER_ADMIN") && (!item.hideForViewer || role !== "VIEWER"),
  );
  return { user, items };
}

function Avatar({ name, className }: { name?: string; className: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-ci-green-700 font-bold text-white", className)}>
      {(name || "A").trim().charAt(0)}
    </span>
  );
}

function Brand() {
  return (
    <Link href="/admin/dashboard" className="flex items-center gap-3 rounded-full">
      <Image src={withBasePath("/SCiUS_Logo.webp")} alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-stone-900">โครงการ วมว. - ม.ทักษิณ</span>
        <span className="block truncate text-xs text-stone-500">ระบบจัดการรับสมัคร</span>
      </span>
    </Link>
  );
}

/** Desktop: the floating panel on the left. */
function SidebarBody() {
  const pathname = usePathname();
  const { user, items } = useAdminMenu();

  return (
    <>
      <div className="p-4">
        <Brand />
      </div>

      <nav aria-label="เมนูผู้ดูแลระบบ" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((item) => (
          <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="side-link">
            <item.icon aria-hidden />
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="m-3 flex items-center gap-3 rounded-2xl bg-stone-100 p-2 pl-3">
        <Avatar name={user?.name} className="h-10 w-10 text-sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-stone-900">{user?.name || "ผู้ดูแลระบบ"}</span>
          <span className="block truncate text-xs text-stone-500">{roleLabel[user?.adminRole ?? ""] ?? "Admin"}</span>
        </span>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: withBasePath("/login?staff") })}
          aria-label="ออกจากระบบ"
          title="ออกจากระบบ"
          className="icon-btn icon-btn-danger hover:bg-white"
        >
          <LogOut />
        </button>
      </div>
    </>
  );
}

/**
 * Phones and tablets, laid out like the student area: a slim bar on top, a floating tab bar at
 * the bottom within thumb reach, and a round button beside it that opens the other menus as a
 * sheet. The menu button is highlighted while the current page is one of those in the sheet.
 */
function MobileNav() {
  const pathname = usePathname();
  const { user, items } = useAdminMenu();
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const tabs = items.filter((i) => i.tab);
  const more = items.filter((i) => !i.tab);
  const isActive = (href: string) => pathname === href;
  const inSheet = more.some((i) => isActive(i.href));

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    // `contents`: the sticky top bar then sticks within the whole page, not this wrapper
    <div className="contents lg:hidden print:hidden">
      {/* Top bar */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin/dashboard" className={cn("flex h-12 min-w-0 items-center gap-2.5 rounded-full pl-1.5 pr-5", floating, ring)}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-stone-200">
              <Image src={withBasePath("/SCiUS_Logo.webp")} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold text-stone-900">โครงการ วมว. - ม.ทักษิณ</span>
              <span className="block truncate text-xs text-stone-500">ระบบจัดการรับสมัคร</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="admin-menu"
            aria-label="เมนูบัญชี"
            className={cn("flex h-12 shrink-0 items-center rounded-full p-1.5", floating, ring)}
          >
            <Avatar name={user?.name} className="h-9 w-9 text-sm" />
          </button>
        </div>
      </header>

      {/* Bottom tab bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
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
                  "flex flex-col items-center justify-center gap-0.5 rounded-full text-xs transition-colors",
                  ring,
                  isActive(t.href) ? activePill : "text-stone-500 hover:text-stone-900",
                )}
              >
                <t.icon aria-hidden className="h-5 w-5" />
                <span className="max-w-full truncate px-1">{t.short}</span>
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="admin-menu"
            className={cn(
              "flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs transition-colors",
              ring,
              open || inSheet ? cn(activePill, "shadow-lg") : cn(floating, "text-stone-600"),
            )}
          >
            {open ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
            {open ? "ปิด" : "เมนู"}
          </button>
        </div>
      </div>

      {/* Menu sheet above the tab bar */}
      {open && (
        <>
          <button
            type="button"
            aria-label="ปิดเมนู"
            tabIndex={-1}
            onClick={close}
            className="fixed inset-0 z-30 cursor-default bg-stone-900/20 backdrop-blur-[2px]"
          />
          <div
            id="admin-menu"
            ref={sheet}
            role="dialog"
            aria-label="เมนู"
            className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-h-[calc(100svh-7.5rem)] max-w-xl origin-bottom overflow-y-auto rounded-[1.75rem] bg-white p-4 shadow-2xl ring-1 ring-stone-200 motion-safe:animate-[menu-in_180ms_ease-out] sm:inset-x-6"
          >
            <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3">
              <Avatar name={user?.name} className="h-11 w-11" />
              <div className="min-w-0">
                <p className="truncate font-bold text-stone-900">{user?.name || "ผู้ดูแลระบบ"}</p>
                <p className="text-sm text-stone-500">{roleLabel[user?.adminRole ?? ""] ?? "Admin"}</p>
              </div>
            </div>

            <section className="mt-4">
              <h2 className="px-1 text-sm text-stone-500">เมนูอื่น ๆ</h2>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {more.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "flex h-24 flex-col items-center justify-center gap-2 rounded-2xl px-2 text-center text-sm font-bold transition-colors",
                      ring,
                      isActive(item.href) ? activePill : "bg-stone-50 text-stone-800 hover:bg-stone-100",
                    )}
                  >
                    <item.icon aria-hidden className={cn("h-5 w-5", !isActive(item.href) && "text-ci-green-700")} />
                    {item.short}
                  </Link>
                ))}
              </div>
            </section>

            <button
              type="button"
              onClick={() => signOut({ callbackUrl: withBasePath("/login?staff") })}
              className={cn("mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ci-orange-50 text-sm font-bold text-ci-orange-700 transition-colors hover:bg-ci-orange-100", ring)}
            >
              <LogOut aria-hidden className="h-5 w-5" />
              ออกจากระบบ
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function AdminSidebar() {
  return (
    <>
      <MobileNav />

      {/* Desktop: floating panel */}
      <aside className="panel fixed bottom-4 left-4 top-4 hidden w-64 flex-col !rounded-3xl lg:flex">
        <SidebarBody />
      </aside>
    </>
  );
}
