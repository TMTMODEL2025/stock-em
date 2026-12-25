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
      <div className="w-full sm:max-w-md bg-white border-t sm:border border-[#d9dcdf] rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden pb-safe">
        <div className="sm:hidden flex justify-center pt-2 pb-0.5">
          <div className="w-9 h-1 rounded-full bg-[#c5cdd5]" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#e5e7eb]">
          <div>
            <h3 id="edit-row-title" className="text-sm font-bold text-[#1d2d3e]">
              แก้ไขรายการ Batch / Location
            </h3>
            <p className="text-[11px] text-[#556b82] font-mono tabular-nums mt-0.5">
              เวลาบันทึก: {record.timestamp}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 -mr-1 flex items-center justify-center rounded-lg text-[#556b82] hover:text-[#1d2d3e] hover:bg-[#f5f6f7] transition-colors"
            aria-label="ปิดหน้าต่างแก้ไข"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && (
            <div className="p-2.5 rounded-lg bg-[#fff0f0] border border-[#f5c2c2] text-xs text-[#aa0808]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="edit-batch" className="block text-[11px] font-semibold text-[#556b82] mb-1">
              Batch
            </label>
            <input
              id="edit-batch"
              type="text"
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="fiori-input w-full h-9 px-3 font-mono text-sm rounded-lg"
              required
            />
          </div>

          <div>
            <label htmlFor="edit-location" className="block text-[11px] font-semibold text-[#556b82] mb-1">
              Location
            </label>
            <input
              id="edit-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="fiori-input w-full h-9 px-3 font-mono text-sm rounded-lg"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 pt-3 border-t border-[#e5e7eb]">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 text-xs font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-semibold text-white bg-[#0070f2] rounded-lg hover:bg-[#0064d9] transition-colors whitespace-nowrap"
            >
              บันทึกการแก้ไข
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
