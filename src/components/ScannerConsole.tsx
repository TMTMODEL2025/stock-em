import React, { useEffect, useRef, useState } from 'react';
import {
  Layers,
  MapPin,
  X,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { PendingBatchItem, ScanTargetField } from '../types/stock';

interface ScannerConsoleProps {
  activeTarget: ScanTargetField;
  onChangeTarget: (target: ScanTargetField) => void;
  pendingBatches: PendingBatchItem[];
  onAddBatch: (batchCode: string) => void;
  onRemovePendingBatch: (id: string) => void;
  onClearPendingBatches: () => void;
  onCommitLocation: (locationCode: string) => void;
  statusBanner: { type: 'success' | 'error'; message: string } | null;
  pendingSyncCount: number;
  externalFocusTrigger: number;
}

export const ScannerConsole: React.FC<ScannerConsoleProps> = ({
  activeTarget,
  onChangeTarget,
  pendingBatches,
  onAddBatch,
  onRemovePendingBatch,
  onClearPendingBatches,
  onCommitLocation,
  statusBanner,
  pendingSyncCount,
  externalFocusTrigger,
}) => {
  const [batchInput, setBatchInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const batchInputRef = useRef<HTMLInputElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);

  // Sync keyboard focus with active target when triggered intentionally
  useEffect(() => {
    if (externalFocusTrigger === 0) return;
    if (activeTarget === 'batch') {
      batchInputRef.current?.focus();
    } else {
      locationInputRef.current?.focus();
    }
  }, [activeTarget, externalFocusTrigger]);

  // Handheld scanner hotkeys: F2 = Batch, F3 = Location
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        onChangeTarget('batch');
        batchInputRef.current?.focus();
        batchInputRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        onChangeTarget('location');
        locationInputRef.current?.focus();
        locationInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onChangeTarget]);

  const isInvalidBarcodePayload = (raw: string): boolean => {
    return /^https?:\/\//i.test(raw) || /[\r\n]/.test(raw);
  };

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = batchInput.trim();
    if (!cleaned) return;

    if (isInvalidBarcodePayload(cleaned)) {
      setInputError('รองรับเฉพาะบาร์โค้ด 1D เท่านั้น ไม่รองรับลิงก์หรือ QR Code');
      setBatchInput('');
      batchInputRef.current?.focus();
      return;
    }

    setInputError(null);
    onAddBatch(cleaned);
    setBatchInput('');
    requestAnimationFrame(() => batchInputRef.current?.focus());
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = locationInput.trim();
    if (!cleaned) return;

    if (isInvalidBarcodePayload(cleaned)) {
      setInputError('รองรับเฉพาะบาร์โค้ด 1D เท่านั้น ไม่รองรับลิงก์หรือ QR Code');
      setLocationInput('');
      locationInputRef.current?.focus();
      return;
    }

    setInputError(null);
    onCommitLocation(cleaned);
    setLocationInput('');
  };

  return (
    <section
      aria-label="ช่องสแกน Batch และ Location"
      className="fiori-card rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Feedback Banner */}
      {(inputError || statusBanner) && (
        <div
          role={inputError || statusBanner?.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium ${
            inputError || statusBanner?.type === 'error'
              ? 'bg-[#fff0f0] border-[#f5c2c2] text-[#aa0808]'
              : 'bg-[#eef8f0] border-[#b7dfc1] text-[#256f3a]'
          }`}
        >
          {inputError || statusBanner?.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{inputError || statusBanner?.message}</span>
        </div>
      )}

      {/* Strictly 2 Scan Fields Only: Batch & Location */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Field 1: Batch Scan Input (Accumulate) */}
        <form onSubmit={handleBatchSubmit} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="fiori-batch-input"
              className={`flex items-center gap-1.5 text-sm font-bold ${
                activeTarget === 'batch' ? 'text-[#0070f2]' : 'text-[#1d2d3e]'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>1. ช่องสแกน Batch (สะสม)</span>
            </label>
            <span className="text-xs font-mono font-semibold text-[#0070f2] tabular-nums">
              สะสมแล้ว {pendingBatches.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={batchInputRef}
              id="fiori-batch-input"
              type="text"
              value={batchInput}
              onFocus={() => onChangeTarget('batch')}
              onChange={(e) => setBatchInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="สแกนบาร์โค้ด Batch สะสมไว้..."
              className={`flex-1 min-w-0 h-13 px-3.5 font-mono text-base font-semibold rounded-xl border-2 transition-colors focus:outline-none ${
                activeTarget === 'batch'
                  ? 'bg-white border-[#0070f2] text-[#1d2d3e] ring-4 ring-[#0070f2]/12'
                  : 'fiori-input'
              }`}
            />
            <button
              type="submit"
              disabled={!batchInput.trim()}
              className="h-13 px-4 text-sm font-semibold text-white bg-[#0070f2] rounded-xl hover:bg-[#0064d9] active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              เพิ่ม
            </button>
          </div>
        </form>

        {/* Field 2: Location Scan Input (Auto-Save All Accumulated Batches) */}
        <form onSubmit={handleLocationSubmit} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="fiori-location-input"
              className={`flex items-center gap-1.5 text-sm font-bold ${
                activeTarget === 'location' ? 'text-[#256f3a]' : 'text-[#1d2d3e]'
              }`}
            >
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>2. ช่องสแกน Location (บันทึกทันที)</span>
            </label>
            <span className="hidden sm:inline text-xs font-mono text-[#556b82]">F3</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={locationInputRef}
              id="fiori-location-input"
              type="text"
              value={locationInput}
              onFocus={() => onChangeTarget('location')}
              onChange={(e) => setLocationInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={
                pendingBatches.length > 0
                  ? `สแกน Location เพื่อบันทึก ${pendingBatches.length} Batch...`
                  : 'สแกน Batch ก่อน แล้วสแกน Location'
              }
              className={`flex-1 min-w-0 h-13 px-3.5 font-mono text-base font-semibold rounded-xl border-2 transition-colors focus:outline-none ${
                activeTarget === 'location'
                  ? 'bg-white border-[#256f3a] text-[#1d2d3e] ring-4 ring-[#256f3a]/12'
                  : 'fiori-input'
              }`}
            />
            <button
              type="submit"
              disabled={!locationInput.trim() || pendingBatches.length === 0}
              className="h-13 px-4 text-sm font-semibold text-white bg-[#256f3a] rounded-xl hover:bg-[#1e5c2f] active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              บันทึก
            </button>
          </div>
        </form>
      </div>

      {/* Pending Accumulated Batch Queue */}
      <div className="pt-3.5 border-t border-[#e5e7eb] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#556b82] tabular-nums">
            รายการ Batch ที่สแกนสะสมไว้ ({pendingBatches.length} รายการ)
          </div>

          <div className="flex items-center gap-2">
            {pendingSyncCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#e76500] tabular-nums">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>กำลังส่ง Sheets ({pendingSyncCount})</span>
              </span>
            )}

            {pendingBatches.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onClearPendingBatches}
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-[#aa0808] hover:bg-[#fff0f0] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ล้างที่สะสม</span>
                </button>

                {activeTarget === 'batch' && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTarget('location');
                      locationInputRef.current?.focus();
                    }}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-white bg-[#256f3a] rounded-lg hover:bg-[#1e5c2f] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>พร้อมแล้ว สแกน Location</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {pendingBatches.length === 0 ? (
          <div className="py-3 px-3.5 rounded-xl bg-[#f5f6f7] text-xs text-[#556b82] text-center">
            ยังไม่มี Batch ที่สะสม — สแกนบาร์โค้ด Batch ได้เรื่อยๆ จากกล้องด้านบนหรือช่องที่ 1
          </div>
        ) : (
          <div className="divide-y divide-[#e5e7eb] rounded-xl border border-[#d9dcdf] bg-[#fafbfc] max-h-52 overflow-y-auto">
            {pendingBatches.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2 min-h-[44px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-[#556b82] w-6 shrink-0">
                    #{pendingBatches.length - idx}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#1d2d3e] truncate">
                    {item.batch}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] tabular-nums text-[#556b82]">
                    {item.scannedAt.slice(11, 19)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePendingBatch(item.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#556b82] hover:text-[#aa0808] hover:bg-[#fff0f0] rounded-lg transition-colors"
                    aria-label={`ลบ Batch ${item.batch}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
