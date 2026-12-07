"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/admin/ui";

type StatusOption = {
  value: string;
  label: string;
  /** Tailwind background class for the option's dot, e.g. "bg-ci-green-500". */
  color: string;
};

type DocTypeOption = {
  value: string;
  label: string;
};

type Props = {
  title: string;
  subtitle?: string;
  currentStatus: string;
  options: StatusOption[];
  requireRemark?: string[];
  onSave: (status: string, remark: string) => void;
  onClose: () => void;
  children?: React.ReactNode;
  // Document revision selection
  revisionDocTypes?: string[];
  onRevisionDocTypesChange?: (types: string[]) => void;
  docTypeOptions?: DocTypeOption[];
};

/** Radio-like list of status cards; shared by the status and result modals. */
export function StatusOptions({
  options,
  selected,
  current,
  onSelect,
  label = "เลือกสถานะ",
}: {
  options: StatusOption[];
  selected: string;
  current: string;
  onSelect: (value: string) => void;
  label?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="field-label">{label}</legend>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onSelect(opt.value)}
          aria-pressed={selected === opt.value}
          className="option-card"
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${opt.color}`} aria-hidden />
          <span className="flex-1">{opt.label}</span>
          {opt.value === current && <span className="text-sm font-medium text-stone-400">ปัจจุบัน</span>}
          {selected === opt.value && <Check className="h-4 w-4 text-stone-900" aria-hidden />}
        </button>
      ))}
    </fieldset>
  );
}

export function StatusChangeModal({
  title, subtitle, currentStatus, options, requireRemark = [],
  onSave, onClose, children,
  revisionDocTypes, onRevisionDocTypesChange, docTypeOptions,
}: Props) {
  const [selected, setSelected] = useState(currentStatus);
  const [remark, setRemark] = useState("");
  const needsRemark = requireRemark.includes(selected);
  const showDocSelection = needsRemark && docTypeOptions && docTypeOptions.length > 0;

  const toggleDocType = (type: string) => {
    if (!onRevisionDocTypesChange || !revisionDocTypes) return;
    if (revisionDocTypes.includes(type)) {
      onRevisionDocTypesChange(revisionDocTypes.filter((t) => t !== type));
    } else {
      onRevisionDocTypesChange([...revisionDocTypes, type]);
    }
  };

  const canSave =
    selected !== currentStatus &&
    !(needsRemark && !remark.trim()) &&
    !(showDocSelection && (!revisionDocTypes || revisionDocTypes.length === 0));

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn flex-1">
            ยกเลิก
          </button>
          <button type="button" onClick={() => onSave(selected, remark)} disabled={!canSave} className="btn btn-dark flex-1">
            บันทึก
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <StatusOptions options={options} selected={selected} current={currentStatus} onSelect={setSelected} />

        {children}

        {showDocSelection && (
          <fieldset className="space-y-2">
            <legend className="field-label">
              เลือกเอกสารที่ต้องแก้ไข <span className="text-ci-orange-500">*</span>
            </legend>
            {docTypeOptions.map((doc) => (
              <label key={doc.value} className="option-card">
                <input
                  type="checkbox"
                  checked={revisionDocTypes?.includes(doc.value) || false}
                  onChange={() => toggleDocType(doc.value)}
                  className="h-4 w-4 accent-ci-blue-600"
                />
                {doc.label}
              </label>
            ))}
          </fieldset>
        )}

        {(needsRemark || selected !== currentStatus) && (
          <div>
            <label htmlFor="status-remark" className="field-label">
              {needsRemark ? (
                <>
                  หมายเหตุ / เหตุผล <span className="text-ci-orange-500">*</span>
                </>
              ) : (
                "หมายเหตุ (ไม่บังคับ)"
              )}
            </label>
            <textarea
              id="status-remark"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={needsRemark ? "ระบุเหตุผลที่ต้องแก้ไข..." : "ระบุหมายเหตุเพิ่มเติม..."}
              rows={needsRemark ? 3 : 2}
              className="field"
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
