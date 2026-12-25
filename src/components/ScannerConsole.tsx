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
      className="fiori-card rounded-2xl p-3 sm:p-4 space-y-3"
    >
      {/* Compact Feedback Banner */}
      {(inputError || statusBanner) && (
        <div
          role={inputError || statusBanner?.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] sm:text-xs font-medium ${
            inputError || statusBanner?.type === 'error'
              ? 'bg-[#fff0f0] border-[#f5c2c2] text-[#aa0808]'
              : 'bg-[#eef8f0] border-[#b7dfc1] text-[#256f3a]'
          }`}
        >
          {inputError || statusBanner?.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="leading-snug">{inputError || statusBanner?.message}</span>
        </div>
      )}

      {/* Strictly 2 Compact Scan Fields: Batch & Location */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Field 1: Batch Scan Input (Accumulate) */}
        <form onSubmit={handleBatchSubmit} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="fiori-batch-input"
              className={`flex items-center gap-1.5 text-xs font-bold ${
                activeTarget === 'batch' ? 'text-[#0070f2]' : 'text-[#1d2d3e]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>1. ช่องสแกน Batch (สะสม)</span>
            </label>
            <span className="text-[11px] font-mono font-semibold text-[#0070f2] tabular-nums">
              สะสม {pendingBatches.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={batchInputRef}
              id="fiori-batch-input"
              type="text"
              value={batchInput}
              onFocus={() => onChangeTarget('batch')}
              onChange={(e) => setBatchInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="สแกนบาร์โค้ด Batch..."
              className={`flex-1 min-w-0 h-10 px-3 font-mono text-sm font-semibold rounded-lg border-2 transition-colors focus:outline-none ${
                activeTarget === 'batch'
                  ? 'bg-white border-[#0070f2] text-[#1d2d3e] ring-2 ring-[#0070f2]/15'
                  : 'fiori-input'
              }`}
            />
            <button
              type="submit"
              disabled={!batchInput.trim()}
              className="h-10 px-3 text-xs font-semibold text-white bg-[#0070f2] rounded-lg hover:bg-[#0064d9] active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              เพิ่ม
            </button>
          </div>
        </form>

        {/* Field 2: Location Scan Input (Auto-Save) */}
        <form onSubmit={handleLocationSubmit} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="fiori-location-input"
              className={`flex items-center gap-1.5 text-xs font-bold ${
                activeTarget === 'location' ? 'text-[#256f3a]' : 'text-[#1d2d3e]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>2. ช่องสแกน Location (บันทึก)</span>
            </label>
            <span className="hidden sm:inline text-[11px] font-mono text-[#556b82]">F3</span>
          </div>

          <div className="flex items-center gap-1.5">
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
                  ? `สแกน Location บันทึก ${pendingBatches.length} Batch...`
                  : 'สแกน Batch ก่อน แล้วสแกน Location'
              }
              className={`flex-1 min-w-0 h-10 px-3 font-mono text-sm font-semibold rounded-lg border-2 transition-colors focus:outline-none ${
                activeTarget === 'location'
                  ? 'bg-white border-[#256f3a] text-[#1d2d3e] ring-2 ring-[#256f3a]/15'
                  : 'fiori-input'
              }`}
            />
            <button
              type="submit"
              disabled={!locationInput.trim() || pendingBatches.length === 0}
              className="h-10 px-3 text-xs font-semibold text-white bg-[#256f3a] rounded-lg hover:bg-[#1e5c2f] active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              บันทึก
            </button>
          </div>
        </form>
      </div>

      {/* Compact Pending Accumulated Batch Queue */}
      <div className="pt-2.5 border-t border-[#e5e7eb] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-[#556b82] tabular-nums">
            Batch ที่สะสมไว้ ({pendingBatches.length})
          </div>

          <div className="flex items-center gap-1.5">
            {pendingSyncCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e76500] tabular-nums">
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                <span>ส่ง Sheets ({pendingSyncCount})</span>
              </span>
            )}

            {pendingBatches.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onClearPendingBatches}
                  className="h-7 inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-[#aa0808] hover:bg-[#fff0f0] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>ล้าง</span>
                </button>

                {activeTarget === 'batch' && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTarget('location');
                      locationInputRef.current?.focus();
                    }}
                    className="h-7 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold text-white bg-[#256f3a] rounded-md hover:bg-[#1e5c2f] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>ไปสแกน Location</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {pendingBatches.length === 0 ? (
          <div className="py-2 px-3 rounded-lg bg-[#f5f6f7] text-[11px] text-[#556b82] text-center">
            ยังไม่มี Batch — สแกน Batch สะสมจากกล้องหรือช่องที่ 1 ได้เลย
          </div>
        ) : (
          <div className="divide-y divide-[#e5e7eb] rounded-lg border border-[#d9dcdf] bg-[#fafbfc] max-h-40 overflow-y-auto">
            {pendingBatches.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-1.5 min-h-[34px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] tabular-nums text-[#556b82] w-5 shrink-0">
                    #{pendingBatches.length - idx}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#1d2d3e] truncate">
                    {item.batch}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[10px] tabular-nums text-[#556b82]">
                    {item.scannedAt.slice(11, 19)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePendingBatch(item.id)}
                    className="h-7 w-7 flex items-center justify-center text-[#556b82] hover:text-[#aa0808] hover:bg-[#fff0f0] rounded-md transition-colors"
                    aria-label={`ลบ Batch ${item.batch}`}
                  >
                    <X className="w-3.5 h-3.5" />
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
