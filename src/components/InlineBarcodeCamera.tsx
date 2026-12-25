import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  Layers,
  MapPin,
  AlertCircle,
  ScanBarcode,
  RefreshCw,
} from 'lucide-react';
import { ScanTargetField } from '../types/stock';

interface InlineBarcodeCameraProps {
  activeTarget: ScanTargetField;
  onChangeTarget: (target: ScanTargetField) => void;
  pendingBatchCount: number;
  lastScanLabel: string | null;
  onBarcodeDetected: (code: string, target: ScanTargetField) => void;
}

// Strictly 1D linear barcodes only (excludes QR_CODE, DATA_MATRIX, AZTEC, PDF_417, MAXICODE)
const BARCODE_1D_FORMATS: Html5QrcodeSupportedFormats[] = [
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.UPC_EAN_EXTENSION,
  Html5QrcodeSupportedFormats.RSS_14,
  Html5QrcodeSupportedFormats.RSS_EXPANDED,
];

const BARCODE_1D_FORMAT_SET = new Set<Html5QrcodeSupportedFormats>(BARCODE_1D_FORMATS);

export const InlineBarcodeCamera: React.FC<InlineBarcodeCameraProps> = ({
  activeTarget,
  onChangeTarget,
  pendingBatchCount,
  lastScanLabel,
  onBarcodeDetected,
}) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activeTargetRef = useRef<ScanTargetField>(activeTarget);
  const onDetectedRef = useRef(onBarcodeDetected);
  const lastCodeRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [cameraActive, setCameraActive] = useState(true);
  const [isStarting, setIsStarting] = useState(true);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [availableCameras, setAvailableCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraIdx, setSelectedCameraIdx] = useState(0);
  const [flashSuccess, setFlashSuccess] = useState(false);
  const [restartCounter, setRestartCounter] = useState(0);

  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);

  useEffect(() => {
    onDetectedRef.current = onBarcodeDetected;
  }, [onBarcodeDetected]);

  useEffect(() => {
    if (!cameraActive) {
      setIsStarting(false);
      return;
    }

    let isMounted = true;
    const elementId = 'fiori-inline-barcode-camera';
    setCameraNotice(null);
    setIsStarting(true);

    const stopExisting = async () => {
      const existing = scannerRef.current;
      scannerRef.current = null;
      if (existing) {
        try {
          await existing.stop();
        } catch {
          // Ignore stop errors
        }
        try {
          existing.clear();
        } catch {
          // Ignore clear errors
        }
      }
    };

    const scanConfig = {
      fps: 15,
      qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
        const visibleHeight = viewportRef.current?.clientHeight || 180;
        const margin = 16;
        const maxWidth = Math.floor(viewfinderWidth);
        const maxHeight = Math.floor(Math.min(viewfinderHeight, visibleHeight));
        return {
          width: Math.min(maxWidth, Math.max(50, maxWidth - margin)),
          height: Math.min(Math.floor(viewfinderHeight), Math.max(50, maxHeight - margin)),
        };
      },
    };

    const handleDecode = (
      decodedText: string,
      decodedResult: { result?: { format?: { format?: Html5QrcodeSupportedFormats } } }
    ) => {
      if (!isMounted) return;

      const detectedFormat = decodedResult?.result?.format?.format;
      if (detectedFormat !== undefined && !BARCODE_1D_FORMAT_SET.has(detectedFormat)) {
        return;
      }

      const cleaned = decodedText.trim();
      if (!cleaned) return;

      const now = Date.now();
      if (lastCodeRef.current.code === cleaned && now - lastCodeRef.current.time < 1600) {
        return;
      }
      if (now - lastCodeRef.current.time < 650) {
        return;
      }

      lastCodeRef.current = { code: cleaned, time: now };
      setFlashSuccess(true);
      window.setTimeout(() => {
        if (isMounted) setFlashSuccess(false);
      }, 320);

      onDetectedRef.current(cleaned, activeTargetRef.current);
    };

    const startCamera = async () => {
      await stopExisting();
      if (!isMounted) return;

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (isMounted) {
          setIsStarting(false);
          setCameraNotice(
            'เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง — สามารถใช้เครื่องยิงบาร์โค้ดหรือพิมพ์ลงช่อง Batch / Location ด้านล่างได้ทันที'
          );
        }
        return;
      }

      try {
        let cameras: Array<{ id: string; label: string }> = [];
        try {
          cameras = await Html5Qrcode.getCameras();
        } catch {
          cameras = [];
        }

        if (!isMounted) return;

        if (cameras.length === 0) {
          setAvailableCameras([]);
          setIsStarting(false);
          setCameraNotice(
            'ไม่พบกล้องบนอุปกรณ์นี้ — สามารถใช้เครื่องยิงบาร์โค้ด USB/Bluetooth ลงช่อง Batch / Location ด้านล่างได้ทันที'
          );
          return;
        }

        // Order rear/environment cameras first for mobile scanning
        const sortedCameras = [...cameras].sort((a, b) => {
          const aBack = /back|rear|environment/i.test(a.label) ? 0 : 1;
          const bBack = /back|rear|environment/i.test(b.label) ? 0 : 1;
          return aBack - bBack;
        });

        setAvailableCameras(sortedCameras);
        const safeIdx = selectedCameraIdx % sortedCameras.length;
        const chosenCamera = sortedCameras[safeIdx];

        const html5QrCode = new Html5Qrcode(elementId, {
          formatsToSupport: BARCODE_1D_FORMATS,
          verbose: false,
        });
        scannerRef.current = html5QrCode;

        try {
          await html5QrCode.start(
            chosenCamera.id,
            scanConfig,
            handleDecode,
            () => {
              // Keep scanning silently
            }
          );
        } catch {
          // Fallback to generic user-facing / default video device if specific ID failed
          await html5QrCode.start(
            { facingMode: 'user' },
            scanConfig,
            handleDecode,
            () => {
              // Keep scanning silently
            }
          );
        }

        if (isMounted) {
          setIsStarting(false);
        }
      } catch (err) {
        if (!isMounted) return;
        setIsStarting(false);
        const errText = String(err ?? '');
        if (/NotAllowedError|Permission/i.test(errText)) {
          setCameraNotice(
            'ยังไม่ได้อนุญาตการใช้งานกล้อง กรุณากดอนุญาตกล้องในเบราว์เซอร์ หรือใช้เครื่องยิงบาร์โค้ดลงช่องด้านล่างแทน'
          );
        } else if (/NotFoundError|Requested device not found/i.test(errText)) {
          setCameraNotice(
            'ไม่พบกล้องบนอุปกรณ์นี้ — สามารถใช้เครื่องยิงบาร์โค้ด USB/Bluetooth ลงช่อง Batch / Location ด้านล่างได้ทันที'
          );
        } else {
          setCameraNotice(
            'ไม่สามารถเปิดกล้องได้ในขณะนี้ สามารถใช้เครื่องยิงบาร์โค้ดหรือพิมพ์ลงช่อง Batch / Location ด้านล่างได้ทันที'
          );
        }
      }
    };

    startCamera();

    return () => {
      isMounted = false;
      stopExisting();
    };
  }, [cameraActive, selectedCameraIdx, restartCounter]);

  return (
    <section
      aria-label="กล้องสแกนบาร์โค้ด 1D ด้านบน"
      className="fiori-card rounded-2xl overflow-hidden"
    >
      {/* Compact Camera Mode Header Bar */}
      <div className="px-3 py-2 bg-white border-b border-[#e5e7eb] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ScanBarcode
            className={`w-4 h-4 shrink-0 ${
              activeTarget === 'batch' ? 'text-[#0070f2]' : 'text-[#256f3a]'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold text-[#1d2d3e] truncate leading-tight">
              {activeTarget === 'batch'
                ? 'กำลังสแกน: Batch (สะสม)'
                : 'กำลังสแกน: Location (บันทึก)'}
            </h1>
            <p className="text-[10px] text-[#556b82] truncate">
              บาร์โค้ด 1D เท่านั้น · ไม่รับ QR
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cameraActive && availableCameras.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedCameraIdx((i) => (i + 1) % availableCameras.length)}
              className="h-8 inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-[#0070f2] bg-[#ebf5fe] border border-[#b9d9fb] rounded-lg hover:bg-[#dcecfd] transition-colors whitespace-nowrap shrink-0"
              aria-label="สลับกล้อง"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>สลับ</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCameraActive((v) => !v)}
            className="h-8 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold text-[#1d2d3e] bg-[#f5f6f7] border border-[#d9dcdf] rounded-lg hover:bg-[#ebedf0] transition-colors whitespace-nowrap shrink-0"
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-3.5 h-3.5 text-[#556b82]" aria-hidden="true" />
                <span>พักกล้อง</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5 text-[#0070f2]" aria-hidden="true" />
                <span>เปิดกล้อง</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Prominent Compact Inline Camera Viewport */}
      <div
        ref={viewportRef}
        className={`relative w-full bg-[#131e29] transition-all ${
          cameraActive ? 'h-[180px] sm:h-[220px]' : 'h-[56px]'
        } flex items-center justify-center overflow-hidden`}
      >
        {cameraActive ? (
          <>
            <div id="fiori-inline-barcode-camera" className="w-full" />

            {flashSuccess && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#256f3a]/30 border-4 border-[#36a41d] transition-opacity"
              />
            )}

            {isStarting && !cameraNotice && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#131e29] text-xs text-white">
                กำลังเปิดกล้องสแกนบาร์โค้ด 1D...
              </div>
            )}

            {cameraNotice && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 bg-[#131e29] text-center">
                <AlertCircle className="w-5 h-5 text-[#9ecbf9]" aria-hidden="true" />
                <p className="text-[11px] sm:text-xs text-white/90 max-w-xs leading-relaxed">
                  {cameraNotice}
                </p>
                <button
                  type="button"
                  onClick={() => setRestartCounter((c) => c + 1)}
                  className="h-8 inline-flex items-center gap-1.5 px-3 text-[11px] font-semibold text-white bg-[#0070f2] rounded-lg hover:bg-[#0064d9]"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>ตรวจสอบกล้องอีกครั้ง</span>
                </button>
              </div>
            )}

            {lastScanLabel && !cameraNotice && !isStarting && (
              <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 max-w-[92%] px-2.5 py-1 rounded-md bg-[#1d2d3e]/88 text-white text-[11px] font-mono truncate">
                {lastScanLabel}
              </div>
            )}
          </>
        ) : (
          <div className="py-3.5 px-3 text-center text-[11px] text-white/80">
            พักกล้องอยู่ — กด “เปิดกล้อง” หรือยิงบาร์โค้ดลงช่องด้านล่างได้ทันที
          </div>
        )}
      </div>

      {/* Compact 2-Step Target Switcher */}
      <div className="p-2 bg-[#f5f6f7] border-t border-[#e5e7eb] grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChangeTarget('batch')}
          className={`h-10 px-2.5 rounded-lg border text-left transition-all flex items-center gap-2 ${
            activeTarget === 'batch'
              ? 'bg-[#0070f2] text-white border-[#0070f2] shadow-xs'
              : 'bg-white text-[#1d2d3e] border-[#d9dcdf] hover:border-[#0070f2]'
          }`}
        >
          <Layers
            className={`w-4 h-4 shrink-0 ${
              activeTarget === 'batch' ? 'text-white' : 'text-[#0070f2]'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-bold leading-tight truncate">
              1. สแกน Batch ({pendingBatchCount})
            </div>
            <div
              className={`text-[10px] leading-tight truncate ${
                activeTarget === 'batch' ? 'text-white/85' : 'text-[#556b82]'
              }`}
            >
              สะสมรายการ
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeTarget('location')}
          className={`h-10 px-2.5 rounded-lg border text-left transition-all flex items-center gap-2 ${
            activeTarget === 'location'
              ? 'bg-[#256f3a] text-white border-[#256f3a] shadow-xs'
              : 'bg-white text-[#1d2d3e] border-[#d9dcdf] hover:border-[#256f3a]'
          }`}
        >
          <MapPin
            className={`w-4 h-4 shrink-0 ${
              activeTarget === 'location' ? 'text-white' : 'text-[#256f3a]'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-bold leading-tight truncate">
              2. สแกน Location
            </div>
            <div
              className={`text-[10px] leading-tight truncate ${
                activeTarget === 'location' ? 'text-white/85' : 'text-[#556b82]'
              }`}
            >
              {pendingBatchCount > 0 ? 'ยิงเพื่อบันทึก' : 'สแกน Batch ก่อน'}
            </div>
          </div>
        </button>
      </div>
    </section>
  );
};
