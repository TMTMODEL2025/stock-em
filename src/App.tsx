import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  ExternalLink,
  ScanBarcode,
  Settings2,
  BarChart3,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  appendRecordsToWebhook,
  DEFAULT_WEBHOOK_CONFIG,
  deleteRecordInWebhook,
  fetchRowsFromWebhook,
  formatLocalTimestamp,
  generateShortId,
  testWebhookConnection,
  updateRecordInWebhook,
  validateAppsScriptWebhookUrl,
} from './services/googleSheets';
import {
  PendingBatchItem,
  ScanTargetField,
  SheetWebhookConfig,
  StockScanRecord,
  WorkspaceView,
} from './types/stock';
import { playScanBeep } from './utils/sound';
import { InlineBarcodeCamera } from './components/InlineBarcodeCamera';
import { SheetSetupPanel } from './components/SheetSetupPanel';
import { ScannerConsole } from './components/ScannerConsole';
import { StockRecordsTable } from './components/StockRecordsTable';
import { ConfirmModal } from './components/ConfirmModal';
import { EditRowModal } from './components/EditRowModal';

const STORAGE_RECORDS_KEY = 'stockscan_batch_loc_records_v2';
const STORAGE_PENDING_KEY = 'stockscan_pending_batches_v2';
const STORAGE_WEBHOOK_KEY = 'stockscan_webhook_v1';
const STORAGE_SOUND_KEY = 'stockscan_sound_v2';

interface PendingConfirmAction {
  title: string;
  description: string;
  details: Array<{ label: string; value: string }>;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  execute: () => Promise<void>;
}

function loadStoredRecords(): StockScanRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => ({
        ...item,
        syncStatus: item.syncStatus === 'saving' ? 'local' : item.syncStatus,
      }));
    }
  } catch {
    // Ignore corrupted storage
  }
  return [];
}

function loadStoredPendingBatches(): PendingBatchItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredWebhookConfig(): SheetWebhookConfig {
  try {
    const raw = localStorage.getItem(STORAGE_WEBHOOK_KEY);
    if (!raw) return DEFAULT_WEBHOOK_CONFIG;
    const parsed = JSON.parse(raw);
    const savedUrl = typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl.trim() : '';
    const effectiveUrl = savedUrl || DEFAULT_WEBHOOK_CONFIG.webhookUrl;
    return {
      webhookUrl: effectiveUrl,
      sheetUrl:
        typeof parsed.sheetUrl === 'string' && parsed.sheetUrl.trim()
          ? parsed.sheetUrl
          : DEFAULT_WEBHOOK_CONFIG.sheetUrl,
      sheetName:
        typeof parsed.sheetName === 'string' && parsed.sheetName.trim()
          ? parsed.sheetName
          : effectiveUrl
          ? DEFAULT_WEBHOOK_CONFIG.sheetName
          : '',
      operatorName:
        typeof parsed.operatorName === 'string' && parsed.operatorName.trim()
          ? parsed.operatorName
          : 'Staff',
    };
  } catch {
    return DEFAULT_WEBHOOK_CONFIG;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('scanner');
  const [activeTarget, setActiveTarget] = useState<ScanTargetField>('batch');

  const [pendingBatches, setPendingBatches] = useState<PendingBatchItem[]>(() =>
    loadStoredPendingBatches()
  );
  const [records, setRecords] = useState<StockScanRecord[]>(() => loadStoredRecords());
  const [webhookConfig, setWebhookConfig] = useState<SheetWebhookConfig>(() =>
    loadStoredWebhookConfig()
  );

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SOUND_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [lastCameraLabel, setLastCameraLabel] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [sheetSuccess, setSheetSuccess] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  // Modals / Bottom Sheets
  const [editingRecord, setEditingRecord] = useState<StockScanRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);

  // Refs for synchronous access in camera callbacks & background queue
  const saveQueueRef = useRef<StockScanRecord[][]>([]);
  const isDrainingRef = useRef(false);
  const pendingBatchesRef = useRef<PendingBatchItem[]>(pendingBatches);
  const webhookConfigRef = useRef<SheetWebhookConfig>(webhookConfig);
  const soundEnabledRef = useRef<boolean>(soundEnabled);

  useEffect(() => {
    pendingBatchesRef.current = pendingBatches;
    try {
      localStorage.setItem(STORAGE_PENDING_KEY, JSON.stringify(pendingBatches));
    } catch {
      // Ignore storage error
    }
  }, [pendingBatches]);

  useEffect(() => {
    webhookConfigRef.current = webhookConfig;
    try {
      localStorage.setItem(STORAGE_WEBHOOK_KEY, JSON.stringify(webhookConfig));
    } catch {
      // Ignore storage error
    }
  }, [webhookConfig]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      localStorage.setItem(STORAGE_SOUND_KEY, String(soundEnabled));
    } catch {
      // Ignore storage error
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota issues
    }
  }, [records]);

  const isWebhookConnected = Boolean(webhookConfig.webhookUrl.trim());

  const drainSaveQueue = useCallback(async () => {
    if (isDrainingRef.current) return;
    isDrainingRef.current = true;

    try {
      while (saveQueueRef.current.length > 0) {
        const batchGroup = saveQueueRef.current.shift();
        if (!batchGroup || batchGroup.length === 0) continue;

        const targetUrl = webhookConfigRef.current.webhookUrl.trim();
        const ids = new Set(batchGroup.map((r) => r.localId));

        if (!targetUrl) {
          setRecords((prev) =>
            prev.map((r) =>
              ids.has(r.localId) ? { ...r, syncStatus: 'local', errorMessage: undefined } : r
            )
          );
          continue;
        }

        try {
          await appendRecordsToWebhook(targetUrl, batchGroup);
          setRecords((prev) =>
            prev.map((r) =>
              ids.has(r.localId) ? { ...r, syncStatus: 'synced', errorMessage: undefined } : r
            )
          );
          setStatusBanner({
            type: 'success',
            message: `ส่งเข้า Google Sheets สำเร็จ (${batchGroup.length} Batch → ${batchGroup[0].location})`,
          });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'ไม่สามารถส่งข้อมูลเข้า Google Sheets ได้';
          if (soundEnabledRef.current) {
            playScanBeep('error');
          }
          setRecords((prev) =>
            prev.map((r) =>
              ids.has(r.localId) ? { ...r, syncStatus: 'error', errorMessage: message } : r
            )
          );
          setStatusBanner({
            type: 'error',
            message: `ซิงค์ Google Sheets ไม่สำเร็จ: ${message}`,
          });
        }
      }
    } finally {
      isDrainingRef.current = false;
    }
  }, []);

  // Step 1: Accumulate Batch
  const handleAddBatch = useCallback((rawBatch: string) => {
    const cleaned = rawBatch.trim();
    if (!cleaned) return;

    const newItem: PendingBatchItem = {
      id: generateShortId(),
      batch: cleaned,
      scannedAt: formatLocalTimestamp(),
    };

    if (soundEnabledRef.current) {
      playScanBeep('field');
    }

    setPendingBatches((prev) => [newItem, ...prev]);
    setLastCameraLabel(`+ Batch: ${cleaned}`);
    setStatusBanner({
      type: 'success',
      message: `สะสม Batch "${cleaned}" แล้ว (รวม ${pendingBatchesRef.current.length + 1} รายการ)`,
    });
  }, []);

  const handleRemovePendingBatch = useCallback((id: string) => {
    setPendingBatches((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearPendingBatches = useCallback(() => {
    setPendingBatches([]);
    setLastCameraLabel(null);
    setStatusBanner(null);
    setActiveTarget('batch');
  }, []);

  // Step 2: Scan Location -> Automatically Save All Accumulated Batches!
  const handleCommitLocation = useCallback(
    (rawLocation: string) => {
      const cleanedLocation = rawLocation.trim();
      if (!cleanedLocation) return;

      const currentPending = pendingBatchesRef.current;
      if (currentPending.length === 0) {
        if (soundEnabledRef.current) {
          playScanBeep('error');
        }
        setStatusBanner({
          type: 'error',
          message: 'กรุณาสแกน Batch สะสมอย่างน้อย 1 รายการก่อนสแกน Location',
        });
        setActiveTarget('batch');
        setFocusTrigger((n) => n + 1);
        return;
      }

      const nowTs = formatLocalTimestamp();
      const hasWebhook = Boolean(webhookConfigRef.current.webhookUrl.trim());
      const operator = webhookConfigRef.current.operatorName || 'Staff';

      // Preserve chronological scan order in records with compact 6-char IDs
      const newRecords: StockScanRecord[] = [...currentPending].reverse().map((item) => ({
        localId: generateShortId(),
        timestamp: nowTs,
        location: cleanedLocation,
        batch: item.batch,
        operator,
        syncStatus: hasWebhook ? 'saving' : 'local',
      }));

      if (soundEnabledRef.current) {
        playScanBeep('success');
      }

      setRecords((prev) => [...newRecords.slice().reverse(), ...prev]);
      setPendingBatches([]);
      setActiveTarget('batch');
      setFocusTrigger((n) => n + 1);
      setLastCameraLabel(`บันทึกแล้ว ${newRecords.length} Batch → ${cleanedLocation}`);
      setStatusBanner({
        type: 'success',
        message: hasWebhook
          ? `บันทึก ${newRecords.length} Batch เข้า "${cleanedLocation}" แล้ว — กำลังส่งเข้า Google Sheets...`
          : `บันทึกในเครื่อง ${newRecords.length} Batch เข้า "${cleanedLocation}" แล้ว (ยังไม่ได้เชื่อม Google Sheets)`,
      });

      if (hasWebhook) {
        saveQueueRef.current.push(newRecords);
        drainSaveQueue();
      }
    },
    [drainSaveQueue]
  );

  // Camera callback routes directly to Batch accumulation OR Location auto-save
  const handleCameraBarcodeDetected = useCallback(
    (code: string, target: ScanTargetField) => {
      if (target === 'batch') {
        handleAddBatch(code);
      } else {
        handleCommitLocation(code);
      }
    },
    [handleAddBatch, handleCommitLocation]
  );

  const handleRetryRecord = useCallback(
    (record: StockScanRecord) => {
      if (!webhookConfigRef.current.webhookUrl.trim()) {
        setActiveView('sheet');
        return;
      }
      setRecords((prev) =>
        prev.map((r) =>
          r.localId === record.localId
            ? { ...r, syncStatus: 'saving', errorMessage: undefined }
            : r
        )
      );
      saveQueueRef.current.push([{ ...record, syncStatus: 'saving' }]);
      drainSaveQueue();
    },
    [drainSaveQueue]
  );

  const handleSaveAndTestWebhook = async (nextConfig: SheetWebhookConfig) => {
    setSheetError(null);
    setSheetSuccess(null);

    if (!nextConfig.webhookUrl.trim()) {
      setWebhookConfig({
        ...nextConfig,
        webhookUrl: '',
        sheetName: '',
      });
      setSheetSuccess('บันทึกชื่อผู้ตรวจนับเรียบร้อยแล้ว');
      return;
    }

    const urlError = validateAppsScriptWebhookUrl(nextConfig.webhookUrl);
    if (urlError) {
      setSheetError(urlError);
      return;
    }

    setIsBusy(true);
    try {
      const result = await testWebhookConnection(nextConfig.webhookUrl);
      const updatedConfig: SheetWebhookConfig = {
        ...nextConfig,
        sheetName: result.sheetName,
      };
      webhookConfigRef.current = updatedConfig;
      setWebhookConfig(updatedConfig);
      setSheetSuccess(`เชื่อมต่อ Google Sheets สำเร็จ (${result.sheetName}) — พร้อมบันทึกอัตโนมัติ`);
    } catch (err) {
      setSheetError(
        err instanceof Error
          ? err.message
          : 'ทดสอบการเชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบลิงก์และสิทธิ์ Deployment เป็น Anyone'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectWebhook = () => {
    setWebhookConfig((prev) => ({
      ...prev,
      webhookUrl: '',
      sheetName: '',
    }));
    setSheetSuccess('ยกเลิกการเชื่อม Webhook แล้ว ระบบยังคงบันทึกข้อมูลในเครื่องอัตโนมัติ');
    setSheetError(null);
  };

  const handleSyncAllLocal = async () => {
    const targetUrl = webhookConfigRef.current.webhookUrl.trim();
    if (!targetUrl) return;

    const unsynced = records
      .filter((r) => r.syncStatus === 'local' || r.syncStatus === 'error')
      .reverse();

    if (unsynced.length === 0) return;

    setRecords((prev) =>
      prev.map((r) =>
        r.syncStatus === 'local' || r.syncStatus === 'error'
          ? { ...r, syncStatus: 'saving', errorMessage: undefined }
          : r
      )
    );

    saveQueueRef.current.push(unsynced);
    await drainSaveQueue();
  };

  const handlePullFromSheet = async () => {
    const targetUrl = webhookConfigRef.current.webhookUrl.trim();
    if (!targetUrl) return;

    setIsBusy(true);
    setSheetError(null);
    setSheetSuccess(null);
    try {
      const result = await fetchRowsFromWebhook(targetUrl);
      if (result.sheetName) {
        setWebhookConfig((prev) => ({ ...prev, sheetName: result.sheetName || prev.sheetName }));
      }
      setRecords((prev) => {
        const remoteIds = new Set(result.records.map((r) => r.localId));
        const localOnly = prev.filter(
          (r) => (r.syncStatus === 'local' || r.syncStatus === 'error') && !remoteIds.has(r.localId)
        );
        return [...localOnly, ...result.records];
      });
      setSheetSuccess(`ดึงข้อมูลจาก Google Sheets สำเร็จ (${result.records.length} รายการ)`);
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleEditDraftSubmit = (
    original: StockScanRecord,
    updated: Pick<StockScanRecord, 'location' | 'batch'>
  ) => {
    setEditingRecord(null);
    const updatedRecord: StockScanRecord = {
      ...original,
      ...updated,
    };

    setConfirmAction({
      title: 'ยืนยันการแก้ไขรายการ',
      description:
        isWebhookConnected && original.syncStatus === 'synced'
          ? 'ระบบจะอัปเดตข้อมูลทั้งในเครื่องและใน Google Sheets ที่เชื่อมต่ออยู่'
          : 'ระบบจะอัปเดตข้อมูลรายการนี้ในฐานข้อมูลทันที',
      details: [
        { label: 'Batch', value: updated.batch },
        { label: 'Location', value: updated.location },
      ],
      confirmLabel: 'ยืนยันการแก้ไข',
      variant: 'primary',
      execute: async () => {
        if (webhookConfigRef.current.webhookUrl.trim() && original.syncStatus === 'synced') {
          await updateRecordInWebhook(webhookConfigRef.current.webhookUrl, updatedRecord);
        }
        setRecords((prev) =>
          prev.map((r) => (r.localId === original.localId ? updatedRecord : r))
        );
      },
    });
  };

  const handleRequestDeleteRecord = (record: StockScanRecord) => {
    setConfirmAction({
      title: 'ยืนยันการลบรายการ',
      description:
        isWebhookConnected && record.syncStatus === 'synced'
          ? 'ต้องการลบรายการนี้ออกจากระบบและจาก Google Sheets ถาวรใช่หรือไม่?'
          : 'ต้องการลบรายการนี้ออกจากฐานข้อมูลใช่หรือไม่?',
      details: [
        { label: 'Batch', value: record.batch },
        { label: 'Location', value: record.location },
      ],
      confirmLabel: 'ยืนยันลบรายการ',
      variant: 'danger',
      execute: async () => {
        if (webhookConfigRef.current.webhookUrl.trim() && record.syncStatus === 'synced') {
          await deleteRecordInWebhook(webhookConfigRef.current.webhookUrl, record.localId);
        }
        setRecords((prev) => prev.filter((r) => r.localId !== record.localId));
      },
    });
  };

  const handleRequestClearAll = () => {
    setConfirmAction({
      title: 'ล้างรายการที่บันทึกบนเครื่องทั้งหมด?',
      description:
        'รายการที่แสดงอยู่บนเครื่องนี้จะถูกล้างออกทั้งหมด (ข้อมูลที่ซิงค์ขึ้น Google Sheets แล้วจะยังคงอยู่ในไฟล์ชีต)',
      details: [{ label: 'จำนวนรายการที่จะล้าง', value: `${records.length} รายการ` }],
      confirmLabel: 'ยืนยันล้างรายการ',
      variant: 'danger',
      execute: async () => {
        saveQueueRef.current = [];
        setRecords([]);
      },
    });
  };

  const handleConfirmExecute = async () => {
    if (!confirmAction) return;
    setIsConfirmProcessing(true);
    setSheetError(null);
    try {
      await confirmAction.execute();
      setConfirmAction(null);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ กรุณาลองใหม่');
      setConfirmAction(null);
    } finally {
      setIsConfirmProcessing(false);
    }
  };

  const kpis = useMemo(() => {
    let pendingSyncCount = 0;
    let unsyncedCount = 0;
    const uniqueLocations = new Set<string>();

    for (const r of records) {
      if (r.syncStatus === 'saving') pendingSyncCount += 1;
      if (r.syncStatus === 'local' || r.syncStatus === 'error') unsyncedCount += 1;
      if (r.location) uniqueLocations.add(r.location);
    }

    return {
      totalSaved: records.length,
      uniqueLocations: uniqueLocations.size,
      pendingSyncCount,
      unsyncedCount,
    };
  }, [records]);

  return (
    <div className="min-h-screen bg-[#f5f6f7] flex flex-col">
      {/* Compact SAP Fiori Morning Horizon Shell Bar */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-[#d9dcdf]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-11 md:h-13 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('scanner')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070f2] rounded-lg"
          >
            <span className="w-6 h-6 rounded-md bg-[#0070f2] text-white flex items-center justify-center shrink-0">
              <ScanBarcode className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[#1d2d3e]">
              StockScan
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveView('scanner')}
              className={`h-13 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'scanner'
                  ? 'border-[#0070f2] text-[#0070f2] font-semibold'
                  : 'border-transparent text-[#556b82] hover:text-[#1d2d3e]'
              }`}
            >
              สแกน Batch / Location
            </button>
            <button
              type="button"
              onClick={() => setActiveView('summary')}
              className={`h-13 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'summary'
                  ? 'border-[#0070f2] text-[#0070f2] font-semibold'
                  : 'border-transparent text-[#556b82] hover:text-[#1d2d3e]'
              }`}
            >
              สรุปตาม Location
            </button>
            <button
              type="button"
              onClick={() => setActiveView('sheet')}
              className={`h-13 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'sheet'
                  ? 'border-[#0070f2] text-[#0070f2] font-semibold'
                  : 'border-transparent text-[#556b82] hover:text-[#1d2d3e]'
              }`}
            >
              Google Sheets
            </button>
            {webhookConfig.sheetUrl && (
              <a
                href={webhookConfig.sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 h-13 border-b-2 border-transparent text-[#556b82] hover:text-[#1d2d3e] transition-colors whitespace-nowrap shrink-0"
              >
                <span>เปิดไฟล์ชีต</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </nav>

          {/* Zone 3: Single Compact Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="md:hidden h-8 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold text-[#1d2d3e] bg-[#f5f6f7] border border-[#d9dcdf] rounded-lg whitespace-nowrap shrink-0"
              aria-label={soundEnabled ? 'ปิดเสียงบี๊บ' : 'เปิดเสียงบี๊บ'}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#256f3a]" aria-hidden="true" />
                  <span>เสียงเปิด</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#556b82]" aria-hidden="true" />
                  <span>เสียงปิด</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveView(activeView === 'sheet' ? 'scanner' : 'sheet')}
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-white bg-[#0070f2] rounded-lg hover:bg-[#0064d9] transition-colors whitespace-nowrap shrink-0"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {activeView === 'sheet'
                  ? 'ไปหน้าสแกน'
                  : isWebhookConnected
                  ? 'จัดการ Sheets'
                  : 'เชื่อม Sheets'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive SAP Fiori Viewport */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-2.5 sm:px-6 py-2.5 sm:py-4 pb-18 md:pb-8 space-y-3">
        {activeView === 'sheet' ? (
          <SheetSetupPanel
            config={webhookConfig}
            unsyncedCount={kpis.unsyncedCount}
            isBusy={isBusy}
            error={sheetError}
            successMessage={sheetSuccess}
            onSaveAndTest={handleSaveAndTestWebhook}
            onDisconnectWebhook={handleDisconnectWebhook}
            onSyncAllLocal={handleSyncAllLocal}
            onPullFromSheet={handlePullFromSheet}
            onGoToScanner={() => setActiveView('scanner')}
          />
        ) : (
          <>
            {/* Dominant Top Inline 1D Barcode Camera Scanner */}
            {activeView === 'scanner' && (
              <InlineBarcodeCamera
                activeTarget={activeTarget}
                onChangeTarget={setActiveTarget}
                pendingBatchCount={pendingBatches.length}
                lastScanLabel={lastCameraLabel}
                onBarcodeDetected={handleCameraBarcodeDetected}
              />
            )}

            {/* Strictly 2 Scan Inputs: Batch (Accumulate) + Location (Auto-Save) */}
            {activeView === 'scanner' && (
              <ScannerConsole
                activeTarget={activeTarget}
                onChangeTarget={setActiveTarget}
                pendingBatches={pendingBatches}
                onAddBatch={handleAddBatch}
                onRemovePendingBatch={handleRemovePendingBatch}
                onClearPendingBatches={handleClearPendingBatches}
                onCommitLocation={handleCommitLocation}
                statusBanner={statusBanner}
                pendingSyncCount={kpis.pendingSyncCount}
                externalFocusTrigger={focusTrigger}
              />
            )}

            {/* Compact SAP Fiori KPI Tiles */}
            <section aria-label="สรุปจำนวนการสแกน" className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="fiori-card rounded-xl p-2.5 sm:p-3.5">
                <div className="text-[10px] sm:text-xs font-medium text-[#556b82] truncate">
                  รอลง Location
                </div>
                <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#0070f2] leading-tight">
                  {pendingBatches.length.toLocaleString()}
                </div>
              </div>

              <div className="fiori-card rounded-xl p-2.5 sm:p-3.5">
                <div className="text-[10px] sm:text-xs font-medium text-[#556b82] truncate">
                  บันทึกแล้ว
                </div>
                <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#256f3a] leading-tight">
                  {kpis.totalSaved.toLocaleString()}
                </div>
              </div>

              <div className="fiori-card rounded-xl p-2.5 sm:p-3.5">
                <div className="text-[10px] sm:text-xs font-medium text-[#556b82] truncate">
                  Location
                </div>
                <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#1d2d3e] leading-tight">
                  {kpis.uniqueLocations.toLocaleString()}
                </div>
              </div>
            </section>

            {/* Saved Batch / Location Records List */}
            <StockRecordsTable
              records={records}
              isWebhookConnected={isWebhookConnected}
              unsyncedCount={kpis.unsyncedCount}
              isLoading={isBusy}
              defaultTab={activeView === 'summary' ? 'summary' : 'log'}
              onEditRecord={(rec) => setEditingRecord(rec)}
              onDeleteRecord={handleRequestDeleteRecord}
              onRetryRecord={handleRetryRecord}
              onSyncAllLocal={handleSyncAllLocal}
              onClearAllRecords={handleRequestClearAll}
            />
          </>
        )}
      </main>

      {/* Compact Mobile SAP Fiori Fixed Bottom Tab Bar */}
      <nav
        aria-label="แถบนำทางมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#d9dcdf] pb-safe"
      >
        <div className="grid grid-cols-3 h-12">
          <button
            type="button"
            onClick={() => setActiveView('scanner')}
            className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeView === 'scanner' ? 'text-[#0070f2]' : 'text-[#556b82]'
            }`}
          >
            {activeView === 'scanner' && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-7 h-0.5 bg-[#0070f2] rounded-b-full"
              />
            )}
            <ScanBarcode className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
              สแกน
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('summary')}
            className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeView === 'summary' ? 'text-[#0070f2]' : 'text-[#556b82]'
            }`}
          >
            {activeView === 'summary' && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-7 h-0.5 bg-[#0070f2] rounded-b-full"
              />
            )}
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
              สรุปยอด
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('sheet')}
            className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeView === 'sheet' ? 'text-[#0070f2]' : 'text-[#556b82]'
            }`}
          >
            {activeView === 'sheet' && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-7 h-0.5 bg-[#0070f2] rounded-b-full"
              />
            )}
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
              Google Sheets
            </span>
          </button>
        </div>
      </nav>

      {/* Edit Row Bottom Sheet */}
      <EditRowModal
        record={editingRecord}
        onSubmitDraft={handleEditDraftSubmit}
        onClose={() => setEditingRecord(null)}
      />

      {/* Explicit Confirmation Bottom Sheet */}
      <ConfirmModal
        isOpen={confirmAction !== null}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.description ?? ''}
        details={confirmAction?.details}
        confirmLabel={confirmAction?.confirmLabel}
        variant={confirmAction?.variant}
        isProcessing={isConfirmProcessing}
        onConfirm={handleConfirmExecute}
        onCancel={() => {
          if (!isConfirmProcessing) setConfirmAction(null);
        }}
      />
    </div>
  );
}
