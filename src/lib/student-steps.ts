import { Upload, FileSearch, ShieldCheck, Trophy, GraduationCap } from "lucide-react";
import { ROUND2_DOC_LABELS, round2Complete, type FeeOption, type Intent } from "@/lib/round2";
import { ENROLLMENT_DOC_TYPES } from "@/lib/enrollment-docs";

/*
 * Where a student is in the admission flow, from /api/student/status.
 * The home page shows the current step; the status page shows them all.
 */

export type StatusData = {
  documentReview: string;
  documentReviewRemark: string | null;
  revisionDocTypes: string[];
  eligibility: string;
  eligibilityRemark: string | null;
  examResult: string;
  examResultRemark: string | null;
  uploadedDocuments: string[];
  intent: Intent;
  feeOption: FeeOption | null;
  // Enrollment
  confirmationStatus: string | null;
  enrollmentDocReviewStatus: string | null;
  enrollmentDocCount: number;
  /** Set once eligible and staff have assigned a seat. */
  examRoom: { roomNumber: string; seatNumber: string } | null;
};

export type StepState = "complete" | "active" | "locked";

export const stepsConfig = [
  { key: "upload", label: "ยืนยันสิทธิ์และชำระค่าธรรมเนียมสอบรอบสอง", icon: Upload },
  { key: "documentReview", label: "ตรวจสอบเอกสาร", icon: FileSearch },
  { key: "eligibility", label: "สิทธิ์ในการสอบ", icon: ShieldCheck },
  { key: "examResult", label: "ผลการสอบคัดเลือก", icon: Trophy },
  { key: "enrollment", label: "รายงานตัวและมอบตัว", icon: GraduationCap },
] as const;

/** Gave up the right to sit round two: the flow ends at step 2. */
export const isWaived = (data: StatusData) => data.intent === "WAIVED";

export function resolveSteps(data: StatusData) {
  const complete = round2Complete(data.intent, data.feeOption, data.uploadedDocuments);

  const steps: {
    key: string; label: string; icon: typeof Upload;
    state: StepState; statusLabel: string; variant: "success" | "pending" | "danger" | "info";
    remark?: string | null;
    action?: { href: string; label: string };
  }[] = [];

  // Step 1: confirm or give up, then pay or ask for an exemption
  const go = { href: "/student#round2", label: "ไปดำเนินการ" };
  if (complete) {
    const label = isWaived(data)
      ? "แจ้งสละสิทธิ์แล้ว"
      : data.feeOption === "EXEMPT" ? "ยืนยันสิทธิ์ · ส่งหนังสือขอยกเว้นค่าธรรมเนียมแล้ว" : "ยืนยันสิทธิ์ · ส่งหลักฐานชำระเงินแล้ว";
    steps.push({ ...stepsConfig[0], state: "complete", statusLabel: label, variant: isWaived(data) ? "danger" : "success" });
  } else {
    const label =
      data.intent === "PENDING" ? "ยังไม่ได้ยืนยันสิทธิ์หรือสละสิทธิ์"
      : data.intent === "WAIVED" ? "ยังไม่ได้แนบหนังสือสละสิทธิ์"
      : !data.feeOption ? "ยืนยันสิทธิ์แล้ว · ยังไม่ได้เลือกวิธีชำระค่าธรรมเนียม"
      : data.feeOption === "PAY" ? "ยืนยันสิทธิ์แล้ว · ยังไม่ได้แนบหลักฐานชำระเงิน"
      : "ยืนยันสิทธิ์แล้ว · ยังไม่ได้แนบหนังสือขอยกเว้นค่าธรรมเนียม";
    steps.push({ ...stepsConfig[0], state: "active", statusLabel: label, variant: "pending", action: go });
    return steps; // ยังไม่แสดงขั้นถัดไป
  }

  // Step 2: Document Review
  const docStatus = data.documentReview;
  if (docStatus === "APPROVED" && isWaived(data)) {
    steps.push({ ...stepsConfig[1], state: "active", statusLabel: "สละสิทธิ์เข้าสอบรอบสองเรียบร้อยแล้ว", variant: "danger" });
    return steps;
  } else if (docStatus === "APPROVED") {
    steps.push({ ...stepsConfig[1], state: "complete", statusLabel: "เอกสารผ่านการตรวจสอบ", variant: "success" });
  } else if (docStatus === "REVISION") {
    const revDocs = (data.revisionDocTypes || []).map((t: string) => ROUND2_DOC_LABELS[t] || t);
    const revisionDetail = revDocs.length > 0 ? `เอกสารที่ต้องแก้ไข: ${revDocs.join(", ")}` : null;
    steps.push({
      ...stepsConfig[1], state: "active", statusLabel: "เอกสารต้องแก้ไข กรุณาอัปโหลดใหม่", variant: "danger",
      remark: [data.documentReviewRemark, revisionDetail].filter(Boolean).join("\n"),
      action: { href: "/student#round2", label: "ไปแก้ไขเอกสาร" },
    });
    return steps;
  } else {
    steps.push({ ...stepsConfig[1], state: "active", statusLabel: "รอเจ้าหน้าที่ตรวจสอบเอกสาร", variant: "pending" });
    return steps;
  }

  // Step 3: Eligibility
  const eligStatus = data.eligibility;
  if (eligStatus === "ELIGIBLE") {
    steps.push({ ...stepsConfig[2], state: "complete", statusLabel: "มีสิทธิ์สอบ", variant: "success" });
  } else if (eligStatus === "INELIGIBLE") {
    steps.push({ ...stepsConfig[2], state: "active", statusLabel: "ไม่มีสิทธิ์สอบ", variant: "danger", remark: data.eligibilityRemark });
    return steps;
  } else {
    steps.push({ ...stepsConfig[2], state: "active", statusLabel: "รอประกาศสิทธิ์สอบ", variant: "pending" });
    return steps;
  }

  // Step 4: Exam Result
  const examStatus = data.examResult;
  if (examStatus === "PASSED_PRIMARY") {
    steps.push({ ...stepsConfig[3], state: "complete", statusLabel: "สอบผ่าน (ตัวจริง)", variant: "success" });
  } else if (examStatus === "PASSED_RESERVE") {
    steps.push({ ...stepsConfig[3], state: "complete", statusLabel: "สอบผ่าน (สำรอง)", variant: "info" });
  } else if (examStatus === "FAILED") {
    steps.push({ ...stepsConfig[3], state: "active", statusLabel: "ไม่ผ่านการคัดเลือก", variant: "danger", remark: data.examResultRemark });
    return steps;
  } else {
    steps.push({ ...stepsConfig[3], state: "active", statusLabel: "รอประกาศผลสอบ", variant: "pending" });
    return steps;
  }

  // Step 5: Enrollment (only for passed students)
  const confirmStatus = data.confirmationStatus;
  const enrollDocStatus = data.enrollmentDocReviewStatus;
  const enrollDocCount = data.enrollmentDocCount || 0;

  if (confirmStatus === "WAIVED") {
    steps.push({ ...stepsConfig[4], state: "active", statusLabel: "สละสิทธิ์แล้ว", variant: "danger" });
  } else if (confirmStatus === "CONFIRMED") {
    // Confirmed — check document status
    if (enrollDocStatus === "APPROVED") {
      steps.push({ ...stepsConfig[4], state: "complete", statusLabel: "รายงานตัวเสร็จสิ้น", variant: "success" });
    } else if (enrollDocStatus === "REVISION") {
      steps.push({
        ...stepsConfig[4], state: "active", statusLabel: "เอกสารรายงานตัวต้องแก้ไข", variant: "danger",
        action: { href: "/student/enrollment", label: "ไปแก้ไขเอกสาร" },
      });
    } else if (enrollDocCount >= ENROLLMENT_DOC_TYPES.length) {
      steps.push({
        ...stepsConfig[4], state: "active", statusLabel: "ยืนยันสิทธิ์แล้ว รอตรวจเอกสารรายงานตัว", variant: "pending",
      });
    } else {
      steps.push({
        ...stepsConfig[4], state: "active",
        statusLabel: "ยืนยันสิทธิ์แล้ว รอแนบหนังสือยืนยันสิทธิ์",
        variant: "pending",
        action: { href: "/student/enrollment", label: "ไปอัปโหลดเอกสาร" },
      });
    }
  } else {
    // PENDING
    steps.push({
      ...stepsConfig[4], state: "active", statusLabel: "รอยืนยันสิทธิ์", variant: "pending",
      action: { href: "/student/enrollment", label: "ไปยืนยันสิทธิ์" },
    });
  }

  return steps;
}

// Get the latest meaningful status update for notification
export function getLatestUpdate(data: StatusData): { title: string; message: string; variant: "success" | "danger" | "info" } | null {
  const examStatus = data.examResult;
  if (examStatus === "PASSED_PRIMARY") return { title: "ผ่านการคัดเลือก (ตัวจริง)", message: "ยินดีด้วย! คุณสามารถไปยืนยันสิทธิ์ได้แล้ว", variant: "success" };
  if (examStatus === "PASSED_RESERVE") return { title: "ผ่านการคัดเลือก (สำรอง)", message: "คุณอยู่ในลำดับสำรอง สามารถไปยืนยันสิทธิ์ได้", variant: "info" };
  if (examStatus === "FAILED") return { title: "ไม่ผ่านการคัดเลือก", message: "ขอบคุณที่เข้าร่วมสอบคัดเลือก", variant: "danger" };

  const eligStatus = data.eligibility;
  if (eligStatus === "ELIGIBLE") return { title: "มีสิทธิ์สอบ", message: "คุณได้รับสิทธิ์ในการเข้าสอบคัดเลือกแล้ว", variant: "success" };
  if (eligStatus === "INELIGIBLE") return { title: "ไม่มีสิทธิ์สอบ", message: "กรุณาติดต่อเจ้าหน้าที่หากมีข้อสงสัย", variant: "danger" };

  const docStatus = data.documentReview;
  if (docStatus === "APPROVED" && data.intent === "WAIVED") return null;
  if (docStatus === "APPROVED") return { title: "เอกสารผ่านการตรวจสอบ", message: "เอกสารของคุณได้รับการอนุมัติแล้ว", variant: "success" };
  if (docStatus === "REVISION") return { title: "เอกสารต้องแก้ไข", message: "กรุณาตรวจสอบและอัปโหลดเอกสารใหม่", variant: "danger" };

  return null;
}


export type ResolvedStep = ReturnType<typeof resolveSteps>[number];
