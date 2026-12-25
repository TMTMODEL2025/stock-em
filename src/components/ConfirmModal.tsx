import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isProcessing?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  details,
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  variant = 'danger',
  isProcessing = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1d2d3e]/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white border-t sm:border border-[#d9dcdf] rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe">
        {/* Mobile Fiori Sheet Grab Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#c5cdd5]" aria-hidden="true" />
        </div>

        <div className="flex items-start justify-between gap-3 px-5 pt-4 sm:pt-5 pb-3">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 mt-0.5 shrink-0 ${
                variant === 'danger' ? 'text-[#aa0808]' : 'text-[#e76500]'
              }`}
              aria-hidden="true"
            />
            <div>
              <h3 id="confirm-modal-title" className="text-base font-bold text-[#1d2d3e]">
                {title}
              </h3>
              <p className="mt-1 text-sm text-[#556b82] leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#556b82] hover:text-[#1d2d3e] hover:bg-[#f5f6f7] transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {details && details.length > 0 && (
          <div className="mx-5 mb-4 p-3.5 bg-[#f5f6f7] border border-[#e5e7eb] rounded-xl space-y-2 text-sm">
            {details.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-4">
                <span className="text-[#556b82]">{item.label}</span>
                <span className="font-mono font-semibold text-[#1d2d3e] truncate max-w-[220px]">
                  {item.value || '—'}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 px-5 py-4 bg-[#f5f6f7] border-t border-[#e5e7eb]">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className={`min-h-[44px] px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-[#aa0808] hover:bg-[#8e0606]'
                : 'bg-[#0070f2] hover:bg-[#0064d9]'
            }`}
          >
            {isProcessing ? 'กำลังดำเนินการ...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
