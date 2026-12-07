type BadgeVariant = "pending" | "success" | "danger" | "info" | "warning" | "muted";

const variantClass: Record<BadgeVariant, string> = {
  pending: "badge",
  success: "badge badge-success",
  danger: "badge badge-danger",
  info: "badge badge-info",
  warning: "badge badge-warning",
  muted: "badge badge-muted",
};

const statusMap: Record<string, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: "รอตรวจสอบ", variant: "pending" },
  REVISION: { label: "แก้ไข", variant: "warning" },
  APPROVED: { label: "ผ่าน", variant: "success" },
  ELIGIBLE: { label: "มีสิทธิ์สอบ", variant: "success" },
  INELIGIBLE: { label: "ไม่มีสิทธิ์สอบ", variant: "danger" },
  FAILED: { label: "ไม่ผ่าน", variant: "danger" },
  PASSED_PRIMARY: { label: "ผ่าน (ตัวจริง)", variant: "success" },
  PASSED_RESERVE: { label: "ผ่าน (สำรอง)", variant: "info" },
  CONFIRMED: { label: "ยืนยันสิทธิ์", variant: "success" },
  WAIVED: { label: "สละสิทธิ์", variant: "danger" },
};

/** Status pill. Pass `label` + `variant` to show something that is not a known status. */
export function StatusBadge({ status, label, variant }: { status?: string; label?: string; variant?: BadgeVariant }) {
  const config = (status && statusMap[status]) || { label: label ?? status ?? "-", variant: variant ?? "pending" };
  return <span className={variantClass[variant ?? config.variant]}>{label ?? config.label}</span>;
}
