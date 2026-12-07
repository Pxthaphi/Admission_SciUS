import type { FieldSpec } from "@/components/student/profile/fields";
import { THAI_PROVINCES } from "@/lib/provinces";

/* The parts of the applicant's record a student fills in themselves. */

export type ProfileSectionKey = "personal" | "address" | "parent";

export const RELATIONS = ["บิดา", "มารดา", "ปู่", "ย่า", "ตา", "ยาย", "ลุง", "ป้า", "น้า", "อา", "พี่", "อื่นๆ"] as const;

export const PROFILE_SECTIONS: Record<ProfileSectionKey, { title: string; fields: FieldSpec[] }> = {
  personal: {
    title: "ข้อมูลส่วนตัว",
    fields: [
      { key: "dateOfBirth", label: "วันเกิด", kind: "date", wide: true },
      { key: "phone", label: "โทรศัพท์มือถือ", kind: "tel", autoComplete: "tel", placeholder: "เช่น 081-234-5678" },
      { key: "email", label: "อีเมล", kind: "email", autoComplete: "email", placeholder: "เช่น student@gmail.com", optional: true },
      { key: "school", label: "โรงเรียนเดิม", autoComplete: "organization", placeholder: "เช่น โรงเรียนมหาวชิราวุธ", wide: true },
      { key: "province", label: "จังหวัดของโรงเรียน", kind: "select", options: THAI_PROVINCES, placeholder: "เลือกจังหวัดที่ตั้งโรงเรียน", wide: true },
    ],
  },
  address: {
    title: "ที่อยู่ที่ติดต่อได้",
    fields: [
      { key: "addressNo", label: "บ้านเลขที่", placeholder: "เช่น 123/4" },
      { key: "moo", label: "หมู่ที่", placeholder: "เช่น 5", optional: true },
      { key: "village", label: "หมู่บ้าน / อาคาร", placeholder: "เช่น หมู่บ้านสุขใจ", optional: true, wide: true },
      { key: "soi", label: "ซอย", placeholder: "เช่น ราษฎร์อุทิศ 3 (ไม่ต้องพิมพ์ ซ.)", optional: true },
      { key: "road", label: "ถนน", placeholder: "เช่น กาญจนวนิช (ไม่ต้องพิมพ์ ถ.)", optional: true },
      { key: "subDistrict", label: "ตำบล / แขวง", placeholder: "เช่น บ่อยาง" },
      { key: "district", label: "อำเภอ / เขต", placeholder: "เช่น เมืองสงขลา" },
      { key: "addressProvince", label: "จังหวัด", kind: "select", options: THAI_PROVINCES, placeholder: "เลือกจังหวัด" },
      { key: "postalCode", label: "รหัสไปรษณีย์", kind: "postal", autoComplete: "postal-code", placeholder: "เช่น 90000" },
      { key: "homePhone", label: "โทรศัพท์บ้าน", kind: "tel", placeholder: "เช่น 074-123-456", optional: true, wide: true },
    ],
  },
  parent: {
    title: "ผู้ปกครอง",
    fields: [
      { key: "parentName", label: "ชื่อ-นามสกุลผู้ปกครอง", placeholder: "เช่น นายสมชาย ใจดี", wide: true },
      { key: "parentRelation", label: "เกี่ยวข้องเป็น", kind: "select", options: RELATIONS, placeholder: "เลือกความเกี่ยวข้อง" },
      { key: "parentPhone", label: "โทรศัพท์ผู้ปกครอง", kind: "tel", placeholder: "เช่น 081-234-5678" },
      { key: "parentEmail", label: "อีเมลผู้ปกครอง", kind: "email", placeholder: "เช่น parent@gmail.com", optional: true, wide: true },
    ],
  },
};

export const PROFILE_ORDER: ProfileSectionKey[] = ["personal", "address", "parent"];

const has = (record: Record<string, unknown>, key: string) => {
  const v = record[key];
  return v !== null && v !== undefined && v !== "";
};

/** Required fields still empty, per section and in all. */
export function profileGaps(record: Record<string, unknown>) {
  const bySection = Object.fromEntries(
    PROFILE_ORDER.map((k) => [k, PROFILE_SECTIONS[k].fields.filter((f) => !f.optional && !has(record, f.key)).length]),
  ) as Record<ProfileSectionKey, number>;
  const required = PROFILE_ORDER.reduce((n, k) => n + PROFILE_SECTIONS[k].fields.filter((f) => !f.optional).length, 0);
  const missing = PROFILE_ORDER.reduce((n, k) => n + bySection[k], 0);
  return { bySection, required, missing, filled: required - missing };
}
