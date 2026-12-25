import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { StockScanRecord } from '../types/stock';

interface EditRowModalProps {
  record: StockScanRecord | null;
  onSubmitDraft: (
    original: StockScanRecord,
    updated: Pick<StockScanRecord, 'location' | 'batch'>
  ) => void;
  onClose: () => void;
}

export const EditRowModal: React.FC<EditRowModalProps> = ({
  record,
  onSubmitDraft,
  onClose,
}) => {
  const [location, setLocation] = useState('');
  const [batch, setBatch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (record) {
      setLocation(record.location);
      setBatch(record.batch);
      setError(null);
    }
  }, [record]);

  if (!record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLocation = location.trim();
    const trimmedBatch = batch.trim();

    if (!trimmedBatch) {
      setError('กรุณาระบุรหัส Batch');
      return;
    }
    if (!trimmedLocation) {
      setError('กรุณาระบุรหัส Location');
      return;
    }

    onSubmitDraft(record, {
      location: trimmedLocation,
      batch: trimmedBatch,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1d2d3e]/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-row-title"
    >
      <div className="w-full sm:max-w-md bg-white border-t sm:border border-[#d9dcdf] rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe">
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#c5cdd5]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#e5e7eb]">
          <div>
            <h3 id="edit-row-title" className="text-base font-bold text-[#1d2d3e]">
              แก้ไขรายการ Batch / Location
            </h3>
            <p className="text-xs text-[#556b82] font-mono tabular-nums mt-0.5">
              เวลาบันทึก: {record.timestamp}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[#556b82] hover:text-[#1d2d3e] hover:bg-[#f5f6f7] transition-colors"
            aria-label="ปิดหน้าต่างแก้ไข"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#fff0f0] border border-[#f5c2c2] text-sm text-[#aa0808]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="edit-batch" className="block text-xs font-semibold text-[#556b82] mb-1.5">
              Batch
            </label>
            <input
              id="edit-batch"
              type="text"
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="fiori-input w-full h-12 px-3.5 font-mono text-base rounded-xl"
              required
            />
          </div>

          <div>
            <label htmlFor="edit-location" className="block text-xs font-semibold text-[#556b82] mb-1.5">
              Location
            </label>
            <input
              id="edit-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="fiori-input w-full h-12 px-3.5 font-mono text-base rounded-xl"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 pt-4 border-t border-[#e5e7eb]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-xl hover:bg-[#f5f6f7] transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#0070f2] rounded-xl hover:bg-[#0064d9] transition-colors"
            >
              บันทึกการแก้ไข
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
