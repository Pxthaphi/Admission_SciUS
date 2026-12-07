import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ArrowUpRight, ChevronRight, FileCheck, GraduationCap, MapPin, School, ShieldCheck, Trophy, Users } from "lucide-react";
import { DashboardReady } from "@/components/shared/dashboard-ready";
import { HeroVideoBackground } from "@/components/shared/hero-video-background";
import { waterVideo } from "@/lib/videos";

export const dynamic = "force-dynamic";

async function getStats() {
  const [
    totalStudents,
    totalSchools,
    totalProvinces,
    docsApproved,
    docsPending,
    docsRevision,
    eligible,
    eligibilityPending,
    resultsPending,
    passedPrimary,
    passedReserve,
    failed,
    confirmed,
    waived,
    confirmPending,
    topProvinces,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.groupBy({ by: ["school"], where: { school: { not: null } } }).then((r) => r.length),
    prisma.student.groupBy({ by: ["province"], where: { province: { not: null } } }).then((r) => r.length),
    prisma.documentReview.count({ where: { status: "APPROVED" } }),
    prisma.documentReview.count({ where: { status: "PENDING", student: { documents: { some: {} } } } }),
    prisma.documentReview.count({ where: { status: "REVISION" } }),
    prisma.examEligibility.count({ where: { status: "ELIGIBLE" } }),
    prisma.examEligibility.count({ where: { status: "PENDING" } }),
    prisma.examResult.count({ where: { result: "PENDING" } }),
    prisma.examResult.count({ where: { result: "PASSED_PRIMARY" } }),
    prisma.examResult.count({ where: { result: "PASSED_RESERVE" } }),
    prisma.examResult.count({ where: { result: "FAILED" } }),
    prisma.enrollment.count({ where: { confirmationStatus: "CONFIRMED" } }),
    prisma.enrollment.count({ where: { confirmationStatus: "WAIVED" } }),
    prisma.enrollment.count({ where: { confirmationStatus: "PENDING" } }),
    prisma.student.groupBy({
      by: ["province"],
      where: { province: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { province: "desc" } },
      take: 5,
    }),
  ]);

  return {
    totalStudents, totalSchools, totalProvinces,
    docsApproved, docsPending, docsRevision,
    eligible, eligibilityPending, resultsPending,
    passedPrimary, passedReserve, failed,
    confirmed, waived, confirmPending,
    topProvinces: topProvinces.map((p) => ({ name: p.province ?? "-", count: p._count._all })),
  };
}

const fmt = (n: number) => n.toLocaleString("th-TH");

export default async function DashboardPage() {
  const [stats, session] = await Promise.all([getStats(), auth()]);
  const name = session?.user?.name ?? "ผู้ดูแลระบบ";
  const today = new Date().toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const passed = stats.passedPrimary + stats.passedReserve;

  const tiles = [
    { label: "ผู้สมัครทั้งหมด", value: fmt(stats.totalStudents), note: "คน", icon: Users, href: "/admin/users", tone: "bg-ci-blue-50 text-ci-blue-600" },
    { label: "โรงเรียน", value: fmt(stats.totalSchools), note: "แห่ง", icon: School, tone: "bg-ci-orange-50 text-ci-orange-600" },
    { label: "จังหวัด", value: fmt(stats.totalProvinces), note: "จังหวัด", icon: MapPin, tone: "bg-ci-yellow-50 text-ci-yellow-600" },
    { label: "มีสิทธิ์สอบ", value: fmt(stats.eligible), note: "คน", icon: ShieldCheck, href: "/admin/eligibility", tone: "bg-ci-green-50 text-ci-green-600" },
  ];

  // Each stage as a share of all applicants; one hue, values labelled directly.
  const funnel = [
    { label: "สมัครแล้ว", value: stats.totalStudents },
    { label: "เอกสารผ่าน", value: stats.docsApproved },
    { label: "มีสิทธิ์สอบ", value: stats.eligible },
    { label: "ผ่านคัดเลือก", value: passed },
    { label: "ยืนยันสิทธิ์", value: stats.confirmed },
  ];
  const funnelMax = Math.max(1, stats.totalStudents);

  const outcomes = [
    { label: "ตัวจริง", value: stats.passedPrimary, badge: "badge badge-success" },
    { label: "สำรอง", value: stats.passedReserve, badge: "badge badge-info" },
    { label: "ไม่ผ่าน", value: stats.failed, badge: "badge badge-danger" },
    { label: "สละสิทธิ์", value: stats.waived, badge: "badge badge-danger" },
  ];

  const todos = [
    { label: "เอกสารรอตรวจสอบ", value: stats.docsPending, href: "/admin/documents", icon: FileCheck },
    { label: "เอกสารรอนักเรียนแก้ไข", value: stats.docsRevision, href: "/admin/documents", icon: FileCheck },
    { label: "สิทธิ์สอบรอพิจารณา", value: stats.eligibilityPending, href: "/admin/eligibility", icon: ShieldCheck },
    { label: "ผลสอบรอประกาศ", value: stats.resultsPending, href: "/admin/results", icon: Trophy },
    { label: "รอยืนยันสิทธิ์", value: stats.confirmPending, href: "/admin/enrollment", icon: GraduationCap },
  ];
  const openTodos = todos.filter((t) => t.value > 0).length;

  const provinceMax = Math.max(1, ...stats.topProvinces.map((p) => p.count));

  return (
    <div className="space-y-4 sm:space-y-6">
      <DashboardReady />

      {/* Banner: same water video as the sign-in screen */}
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-ci-blue-900 text-white">
        <HeroVideoBackground video={waterVideo} className="-z-10" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-ci-blue-950/80 via-ci-blue-900/45 to-ci-blue-900/5" />
        {/* The four logo colours as a thin rule along the bottom */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 flex h-1">
          <span className="flex-1 bg-ci-green-500" />
          <span className="flex-1 bg-ci-orange-500" />
          <span className="flex-1 bg-ci-blue-500" />
          <span className="flex-1 bg-ci-yellow-400" />
        </div>
        <div className="flex min-h-60 flex-col justify-between gap-8 p-6 sm:p-8 md:flex-row md:items-end">
          <div>
            <span className="glass inline-block rounded-full px-3 py-1 text-sm font-medium">{today}</span>
            <h1 className="mt-4 text-2xl font-bold [text-shadow:0_1px_12px_rgb(0_0_0/0.35)]">
              สวัสดี, {name}
            </h1>
            <p className="mt-2 max-w-md text-white/80">
              {openTodos > 0 ? `มีงานรอดำเนินการ ${openTodos} รายการ` : "ไม่มีงานค้าง ทุกอย่างเรียบร้อยดี"}
            </p>
          </div>
          <div className="glass flex items-center gap-4 self-start rounded-3xl p-4 md:self-auto">
            <div>
              <p className="text-sm text-white/75">ผ่านคัดเลือก</p>
              <p className="text-2xl font-bold tabular-nums">{fmt(passed)}</p>
            </div>
            <div className="h-8 w-px bg-white/25" aria-hidden />
            <div>
              <p className="text-sm text-white/75">ยืนยันสิทธิ์</p>
              <p className="text-2xl font-bold tabular-nums">{fmt(stats.confirmed)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Headline numbers */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tiles.map((t) => {
          const body = (
            <>
              <div className="flex items-center justify-between">
                <span className={`flex h-8 w-8 items-center justify-center rounded-full ${t.tone}`}>
                  <t.icon className="h-4 w-4" aria-hidden />
                </span>
                {t.href && <ArrowUpRight className="h-4 w-4 text-stone-300 transition-colors group-hover:text-ci-blue-600" aria-hidden />}
              </div>
              <p className="mt-4 text-sm text-stone-500">{t.label}</p>
              <p className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-stone-900">{t.value}</span>
                <span className="text-sm text-stone-400">{t.note}</span>
              </p>
            </>
          );
          return t.href ? (
            <Link key={t.label} href={t.href} className="panel group p-4 transition-transform duration-300 hover:-translate-y-0.5">
              {body}
            </Link>
          ) : (
            <div key={t.label} className="panel p-4">
              {body}
            </div>
          );
        })}
      </section>

      <section className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        {/* Funnel */}
        <div className="panel p-4 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-stone-900">เส้นทางผู้สมัคร</h2>
            <p className="text-sm text-stone-400">สัดส่วนเทียบกับผู้สมัครทั้งหมด</p>
          </div>
          <ol className="mt-4 space-y-3">
            {funnel.map((s, i) => {
              const pct = Math.round((s.value / funnelMax) * 100);
              return (
                <li key={s.label} className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 sm:grid-cols-[9rem_1fr_5.5rem]">
                  <span className="flex items-center gap-2 text-sm text-stone-600">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ci-blue-50 text-xs font-bold text-ci-blue-700">{i + 1}</span>
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span
                    className="h-2 overflow-hidden rounded-full bg-stone-100"
                    role="img"
                    aria-label={`${s.label} ${fmt(s.value)} คน (${pct}%)`}
                    title={`${s.label}: ${fmt(s.value)} คน (${pct}%)`}
                  >
                    <span className="block h-full rounded-full bg-ci-blue-600" style={{ width: `${s.value > 0 ? Math.max(pct, 2) : 0}%` }} />
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="font-bold text-stone-900">{fmt(s.value)}</span>
                    <span className="ml-1 text-sm text-stone-400">{pct}%</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-stone-100 pt-4 sm:grid-cols-4">
            {outcomes.map((o) => (
              <div key={o.label} className="rounded-2xl bg-stone-50 px-4 py-3">
                <span className={o.badge}>{o.label}</span>
                <p className="mt-2 text-xl font-bold tabular-nums text-stone-900">{fmt(o.value)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* To-dos */}
        <div className="panel flex flex-col p-4 sm:p-6">
          <h2 className="text-base font-bold text-stone-900">งานที่รอดำเนินการ</h2>
          <ul className="-mx-2 mt-3 flex-1">
            {todos.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="group flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-stone-50">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600">
                    <t.icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm text-stone-700">{t.label}</span>
                  <span
                    className={`min-w-8 rounded-full px-2 text-center text-sm font-bold tabular-nums ${
                      t.value > 0 ? "bg-ci-blue-600 text-white" : "bg-stone-100 text-stone-400"
                    }`}
                  >
                    {fmt(t.value)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-stone-300 transition-colors group-hover:text-ci-blue-600" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Provinces */}
      <section className="panel p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-stone-900">จังหวัดที่สมัครมากที่สุด</h2>
          <p className="text-sm text-stone-400">5 อันดับแรก</p>
        </div>
        {stats.topProvinces.length === 0 ? (
          <p className="py-8 text-center text-stone-400">ยังไม่มีข้อมูลจังหวัด</p>
        ) : (
          <ol className="mt-4 grid gap-x-10 gap-y-3 md:grid-cols-2">
            {stats.topProvinces.map((p, i) => (
              <li key={p.name} className="grid grid-cols-[1.5rem_8rem_1fr_3rem] items-center gap-3">
                <span className="text-sm font-bold tabular-nums text-stone-400">{i + 1}</span>
                <span className="truncate text-sm text-stone-700">{p.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-stone-100" role="img" aria-label={`${p.name} ${fmt(p.count)} คน`} title={`${p.name}: ${fmt(p.count)} คน`}>
                  <span className="block h-full rounded-full bg-ci-blue-400" style={{ width: `${Math.max((p.count / provinceMax) * 100, 2)}%` }} />
                </span>
                <span className="text-right font-bold tabular-nums text-stone-900">{fmt(p.count)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
