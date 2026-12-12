/*
 * Documents for รายงานตัวและมอบตัว. Students upload only the confirmation letter, whether they
 * confirm or give up their place. The two enrollment forms are filled in on paper at the school
 * on enrollment day, so they are no longer uploaded.
 */

/** What a student uploads now, confirmed or waived alike. */
export const ENROLLMENT_DOC_TYPES = ["ENROLLMENT_CONFIRM"] as const;

/** Uploaded before the change; still shown to staff where a student already sent them. */
export const LEGACY_ENROLLMENT_DOC_TYPES = ["ENROLLMENT_CONTRACT", "SCHOOL_TRANSFER"] as const;

export const ALL_ENROLLMENT_DOC_TYPES = [...ENROLLMENT_DOC_TYPES, ...LEGACY_ENROLLMENT_DOC_TYPES];

export const ENROLLMENT_DOC_LABELS: Record<string, string> = {
  ENROLLMENT_CONFIRM: "หนังสือยืนยันสิทธิ์เข้าเป็นนักเรียน ม.4",
  ENROLLMENT_CONTRACT: "หนังสือสัญญามอบตัว โครงการ วมว.",
  SCHOOL_TRANSFER: "หนังสือมอบตัว ร.ร.ป่าพะยอมพิทยาคม",
};

/** Forms filled in at the school on enrollment day instead of being uploaded. */
export const IN_PERSON_ENROLLMENT_FORMS = LEGACY_ENROLLMENT_DOC_TYPES.map((t) => ENROLLMENT_DOC_LABELS[t]);

/** How many of the required enrollment documents are among these uploaded types. */
export const countEnrollmentDocs = (types: string[]) =>
  ENROLLMENT_DOC_TYPES.filter((t) => types.includes(t)).length;
