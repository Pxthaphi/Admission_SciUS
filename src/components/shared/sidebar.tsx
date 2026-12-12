"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, FileCheck, ShieldCheck,
  DoorOpen, Trophy, GraduationCap, LogOut, Menu, X, ScrollText, ReceiptText,
} from "lucide-react";

type MenuItem = {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  superAdminOnly?: boolean;
  hideForViewer?: boolean;
};

const menuItems: MenuItem[] = [
  { href: "/admin/dashboard", label: "แดชบอร์ด", icon: LayoutDashboard },
  { href: "/admin/users", label: "จัดการผู้ใช้งาน", icon: Users },
  { href: "/admin/documents", label: "ตรวจสอบเอกสาร", icon: FileCheck },
  { href: "/admin/eligibility", label: "จัดการสิทธิ์สอบ", icon: ShieldCheck },
  { href: "/admin/exam-rooms", label: "จัดการห้องสอบ", icon: DoorOpen },
  { href: "/admin/results", label: "ผลการสอบคัดเลือก", icon: Trophy },
  { href: "/admin/enrollment", label: "รายงานตัว/มอบตัว", icon: GraduationCap },
  { href: "/admin/payment", label: "ตั้งค่าการชำระเงิน", icon: ReceiptText, hideForViewer: true },
  { href: "/admin/audit-logs", label: "ประวัติการใช้งาน", icon: ScrollText, superAdminOnly: true },
];

const roleLabel: Record<string, string> = { SUPER_ADMIN: "Super Admin", ADMIN: "Admin", VIEWER: "Viewer" };

function Brand() {
  return (
    <Link href="/admin/dashboard" className="flex items-center gap-3 rounded-full">
      <Image src="/SCiUS_Logo.webp" alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-stone-900">โครงการ วมว.</span>
        <span className="block truncate text-xs text-stone-500">ระบบจัดการรับสมัคร</span>
      </span>
    </Link>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user as { name?: string; adminRole?: string } | undefined;
  const isSuperAdmin = user?.adminRole === "SUPER_ADMIN";
  const isViewer = user?.adminRole === "VIEWER";
  const items = menuItems.filter((item) => (!item.superAdminOnly || isSuperAdmin) && (!item.hideForViewer || !isViewer));

  return (
    <>
      <div className="p-4">
        <Brand />
      </div>

      <nav aria-label="เมนูผู้ดูแลระบบ" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={pathname === item.href ? "page" : undefined}
            className="side-link"
          >
            <item.icon aria-hidden />
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="m-3 flex items-center gap-3 rounded-2xl bg-stone-100 p-2 pl-3">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ci-green-700 text-sm font-bold text-white"
        >
          {(user?.name || "A").trim().charAt(0)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-stone-900">{user?.name || "ผู้ดูแลระบบ"}</span>
          <span className="block truncate text-xs text-stone-500">{roleLabel[user?.adminRole ?? ""] ?? "Admin"}</span>
        </span>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login?staff" })}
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

export function AdminSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <>
      {/* Phones / tablets: top bar + drawer */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-stone-200/70 bg-stone-100/80 px-4 py-3 backdrop-blur-md lg:hidden">
        <Brand />
        <button type="button" onClick={() => setMobileOpen(true)} aria-label="เปิดเมนู" className="btn btn-sm !px-3">
          <Menu />
        </button>
      </header>

      {mobileOpen && (
        <div className="modal-backdrop !items-stretch !justify-start !p-3 lg:hidden" onClick={() => setMobileOpen(false)}>
          <aside
            className="panel modal relative !max-h-none w-72 !rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={() => setMobileOpen(false)} aria-label="ปิดเมนู" className="icon-btn absolute right-3 top-4">
              <X />
            </button>
            <SidebarBody onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Desktop: floating panel */}
      <aside className="panel fixed bottom-4 left-4 top-4 hidden w-64 flex-col !rounded-3xl lg:flex">
        <SidebarBody />
      </aside>
    </>
  );
}
