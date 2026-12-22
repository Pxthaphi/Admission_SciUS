"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Lock, Pencil } from "lucide-react";
import { DashboardReady } from "@/components/shared/dashboard-ready";
import { ProfileSection, Value } from "@/components/student/profile/profile-section";
import { Field, thaiDate, validate } from "@/components/student/profile/fields";
import { LoadError, PageHeading, panel, primaryButton } from "@/components/student/ui";
import { cn } from "@/lib/utils";
import {
  PROFILE_ORDER as ORDER, PROFILE_SECTIONS as SECTIONS, profileGaps, type ProfileSectionKey as SectionKey,
} from "@/lib/student-profile";

type Profile = {
  nationalId: string;
  examId: string | null;
  prefix: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  school: string | null;
  province: string | null;
  phone: string | null;
  email: string | null;
  addressNo: string | null;
  moo: string | null;
  road: string | null;
  soi: string | null;
  village: string | null;
  subDistrict: string | null;
  district: string | null;
  addressProvince: string | null;
  postalCode: string | null;
  homePhone: string | null;
  parentName: string | null;
  parentRelation: string | null;
  parentPhone: string | null;
  parentEmail: string | null;
};

const valueOf = (p: Profile, key: string) => {
  const v = p[key as keyof Profile];
  if (!v) return "";
  return key === "dateOfBirth" ? String(v).slice(0, 10) : String(v);
};
const phoneText = (v: string | null) => (v && v.length === 10 ? `${v.slice(0, 3)}-${v.slice(3, 6)}-${v.slice(6)}` : v);

/** "12/3 หมู่ 4 ซ.สุขใจ ถ.ราษฎร์ ต.บ่อยาง อ.เมือง จ.สงขลา 90000"; Bangkok uses แขวง / เขต. */
function addressLine(p: Profile) {
  const bkk = p.addressProvince === "กรุงเทพมหานคร";
  return [
    p.addressNo,
    p.moo && `หมู่ ${p.moo}`,
    p.village,
    p.soi && `ซ.${p.soi}`,
    p.road && `ถ.${p.road}`,
    p.subDistrict && `${bkk ? "แขวง" : "ต."}${p.subDistrict}`,
    p.district && `${bkk ? "เขต" : "อ."}${p.district}`,
    p.addressProvince && (bkk ? p.addressProvince : `จ.${p.addressProvince}`),
    p.postalCode,
  ]
    .filter(Boolean)
    .join(" ");
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<SectionKey | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = () =>
    fetch(withBasePath("/api/student/profile"))
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((p: Profile) => {
        setProfile(p);
        setFailed(false);
      })
      .catch(() => setFailed(true));

  useEffect(() => {
    load();
  }, []);

  if (!profile) {
    return (
      <>
        <DashboardReady />
        <PageHeading title="ข้อมูลส่วนตัว" />
        {failed ? (
          <LoadError what="ข้อมูลส่วนตัว" onRetry={load} />
        ) : (
          <div aria-busy="true" aria-label="กำลังโหลด" className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] xl:gap-10">
            <div className="h-40 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
            <div className="space-y-6">
              <div className="h-64 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
              <div className="h-48 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
            </div>
          </div>
        )}
      </>
    );
  }

  const name = `${profile.prefix ?? ""}${profile.firstName} ${profile.lastName}`;

  const startEdit = (key: SectionKey) => {
    setDraft(Object.fromEntries(SECTIONS[key].fields.map((f) => [f.key, valueOf(profile, f.key)])));
    setErrors({});
    setEditing(key);
  };

  const cancel = () => {
    setEditing(null);
    setErrors({});
  };

  const save = async () => {
    if (!editing) return;
    const fields = SECTIONS[editing].fields;
    const found = Object.fromEntries(
      fields.map((f) => [f.key, validate(f, draft[f.key] ?? "")]).filter(([, e]) => e),
    ) as Record<string, string>;
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById(`f-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    const res = await fetch(withBasePath("/api/student/profile"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(fields.map((f) => [f.key, draft[f.key] || null]))),
    });
    setSaving(false);
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      if (body?.field) {
        setErrors({ [body.field]: body.error });
        document.getElementById(`f-${body.field}`)?.focus();
      } else toast.error(body?.error || "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      return;
    }
    setProfile((p) => (p ? { ...p, ...body } : body));
    setEditing(null);
    router.refresh(); // the tab bar's "not complete" dot
    toast.success(`บันทึก${SECTIONS[editing].title}แล้ว`);
  };

  const form = (key: SectionKey) => (
    <div className="grid gap-5 sm:grid-cols-2">
      {SECTIONS[key].fields.map((f) => (
        <Field
          key={f.key}
          spec={f}
          value={draft[f.key] ?? ""}
          error={errors[f.key]}
          onChange={(v) => {
            setDraft((d) => ({ ...d, [f.key]: v }));
            if (errors[f.key]) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== f.key)));
          }}
        />
      ))}
    </div>
  );

  const section = (key: SectionKey, view: React.ReactNode, note?: React.ReactNode) => {
    // Nothing filled in yet: invite the student to start instead of listing empty rows
    const empty = SECTIONS[key].fields.every((f) => !valueOf(profile, f.key));
    return (
    <ProfileSection
      key={key}
      id={key}
      title={SECTIONS[key].title}
      missing={gaps.bySection[key]}
      editing={editing === key}
      locked={editing !== null && editing !== key}
      saving={saving}
      onEdit={() => startEdit(key)}
      onCancel={cancel}
      onSave={save}
      hideEdit={empty}
    >
      {editing === key ? (
        <>
          {note}
          {form(key)}
        </>
      ) : empty ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-stone-50 p-5 sm:flex-row sm:items-center">
          <p className="flex-1 text-stone-600">ยังไม่ได้กรอก{SECTIONS[key].title} ใช้เวลาไม่ถึงนาที</p>
          <button
            type="button"
            onClick={() => startEdit(key)}
            disabled={editing !== null}
            className={cn(primaryButton, "h-11 px-5")}
          >
            <Pencil aria-hidden className="h-4 w-4" />
            กรอก{SECTIONS[key].title}
          </button>
        </div>
      ) : (
        view
      )}
    </ProfileSection>
    );
  };

  const gaps = profileGaps(profile);
  const index = ORDER.map((k) => ({ id: k, label: SECTIONS[k].title, missing: gaps.bySection[k] }));

  return (
    <>
      <DashboardReady />
      <PageHeading title="ข้อมูลส่วนตัว">ใช้ติดต่อเรื่องการสอบและการรายงานตัว ตรวจให้ถูกต้องก่อนบันทึก</PageHeading>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:gap-10">
        <aside className={cn(panel, "min-w-0 p-5 lg:sticky lg:top-24")}>
          <p className="flex items-baseline gap-2">
            <span className="text-[2rem] font-bold leading-none tabular-nums text-stone-900">{gaps.filled}</span>
            <span className="text-stone-500">จาก {gaps.required} ช่องที่ต้องกรอก</span>
          </p>
          <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-full bg-stone-200">
            <span
              className={cn("block h-full rounded-full", gaps.missing ? "bg-ci-yellow-400" : "bg-ci-green-500")}
              style={{ width: `${(gaps.filled / gaps.required) * 100}%` }}
            />
          </span>
          <nav aria-label="ส่วนต่าง ๆ ของหน้านี้" className="mt-4 -mx-2">
            <ul className="flex flex-wrap gap-1 lg:flex-col">
              {index.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="flex min-h-11 items-center gap-2 rounded-full px-3 py-2 text-sm text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-ci-blue-500 lg:rounded-2xl lg:text-base"
                  >
                    <span className="lg:flex-1">{item.label}</span>
                    {item.missing > 0 ? (
                      <span className="rounded-full bg-ci-yellow-100 px-2 text-xs font-bold text-ci-yellow-900">ขาด {item.missing}</span>
                    ) : (
                      <CheckCircle2 aria-label="กรอกครบแล้ว" className="h-4 w-4 text-ci-green-600" />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-4 hidden items-start gap-2 border-t border-stone-200 pt-4 text-sm text-stone-500 lg:flex">
            <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            ชื่อ เลขประจำตัวประชาชน และเลขประจำตัวสอบ แก้ได้โดยเจ้าหน้าที่เท่านั้น
          </p>
        </aside>

        <div className="min-w-0 space-y-6">
        {section(
          "personal",
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Value label="ชื่อ-นามสกุล" wide>{name}</Value>
            <Value label="วันเกิด">{profile.dateOfBirth && thaiDate(profile.dateOfBirth)}</Value>
            <Value label="โทรศัพท์มือถือ">{phoneText(profile.phone)}</Value>
            <Value label="อีเมล" wide>{profile.email}</Value>
            <Value label="โรงเรียนเดิม">{profile.school}</Value>
            <Value label="จังหวัดของโรงเรียน">{profile.province}</Value>
          </dl>,
          <p className="mb-5 flex items-start gap-2 rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-600">
            <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            ชื่อ-นามสกุล เลขประจำตัวประชาชน และเลขประจำตัวสอบ แก้ไขได้โดยเจ้าหน้าที่เท่านั้น
          </p>,
        )}

        {section(
          "address",
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Value label="ที่อยู่" wide>{addressLine(profile)}</Value>
            <Value label="โทรศัพท์บ้าน">{phoneText(profile.homePhone)}</Value>
          </dl>,
        )}

        {section(
          "parent",
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <Value label="ชื่อ-นามสกุล" wide>{profile.parentName}</Value>
            <Value label="เกี่ยวข้องเป็น">{profile.parentRelation}</Value>
            <Value label="โทรศัพท์">{phoneText(profile.parentPhone)}</Value>
            <Value label="อีเมล" wide>{profile.parentEmail}</Value>
          </dl>,
        )}
        </div>
      </div>
    </>
  );
}
