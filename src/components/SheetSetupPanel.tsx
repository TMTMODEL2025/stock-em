import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Link2,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  UploadCloud,
  Unlink,
} from 'lucide-react';
import { SheetWebhookConfig } from '../types/stock';
import { APPS_SCRIPT_TEMPLATE } from '../services/googleSheets';

interface SheetSetupPanelProps {
  config: SheetWebhookConfig;
  unsyncedCount: number;
  isBusy: boolean;
  error: string | null;
  successMessage: string | null;
  onSaveAndTest: (nextConfig: SheetWebhookConfig) => Promise<void>;
  onDisconnectWebhook: () => void;
  onSyncAllLocal: () => Promise<void>;
  onPullFromSheet: () => Promise<void>;
  onGoToScanner: () => void;
}

export const SheetSetupPanel: React.FC<SheetSetupPanelProps> = ({
  config,
  unsyncedCount,
  isBusy,
  error,
  successMessage,
  onSaveAndTest,
  onDisconnectWebhook,
  onSyncAllLocal,
  onPullFromSheet,
  onGoToScanner,
}) => {
  const [webhookUrl, setWebhookUrl] = useState(config.webhookUrl);
  const [sheetUrl, setSheetUrl] = useState(config.sheetUrl);
  const [operatorName, setOperatorName] = useState(config.operatorName || 'Staff');
  const [copiedScript, setCopiedScript] = useState(false);

  const isConnected = Boolean(config.webhookUrl.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveAndTest({
      webhookUrl: webhookUrl.trim(),
      sheetUrl: sheetUrl.trim(),
      sheetName: config.sheetName,
      operatorName: operatorName.trim() || 'Staff',
    });
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#fff0f0] border border-[#f5c2c2] text-xs text-[#aa0808]"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[#aa0808] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#eef8f0] border border-[#b7dfc1] text-xs text-[#256f3a]"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#256f3a] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* Connection Configuration Card */}
        <section className="lg:col-span-6 fiori-card rounded-xl p-3.5 sm:p-5 space-y-3.5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#256f3a]">
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>เชื่อมต่อ Google Sheets แบบไม่ต้องล็อกอิน</span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-[#1d2d3e]">ตั้งค่า Apps Script Web App</h2>
            <p className="text-xs text-[#556b82] leading-relaxed">
              ระบบบันทึกในเครื่องอัตโนมัติทันที และส่งเข้า Google Sheets ทันทีเมื่อใส่ลิงก์ Web App
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="operator-name-input" className="block text-[11px] font-semibold text-[#556b82] mb-1">
                ชื่อผู้ตรวจนับ (Operator)
              </label>
              <input
                id="operator-name-input"
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="เช่น Staff-01 หรือ คลัง A"
                className="fiori-input w-full h-9 px-3 text-xs sm:text-sm rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="webhook-url-input" className="block text-[11px] font-semibold text-[#556b82] mb-1">
                Google Apps Script Web App URL
              </label>
              <input
                id="webhook-url-input"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="fiori-input w-full h-9 px-3 text-xs font-mono rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="sheet-shortcut-url" className="block text-[11px] font-semibold text-[#556b82] mb-1">
                ลิงก์ไฟล์ Google Sheets (ไม่บังคับ)
              </label>
              <input
                id="sheet-shortcut-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                className="fiori-input w-full h-9 px-3 text-xs font-mono rounded-lg"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                disabled={isBusy}
                className="h-9 flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-[#0070f2] rounded-lg hover:bg-[#0064d9] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isBusy
                    ? 'กำลังทดสอบ...'
                    : webhookUrl.trim()
                    ? 'บันทึกและทดสอบ'
                    : 'บันทึกชื่อผู้ตรวจนับ'}
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToScanner}
                className="h-9 px-3 text-xs font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0"
              >
                กลับหน้าสแกน
              </button>

              {isConnected && (
                <button
                  type="button"
                  onClick={() => {
                    setWebhookUrl('');
                    onDisconnectWebhook();
                  }}
                  disabled={isBusy}
                  className="h-9 inline-flex items-center justify-center gap-1 px-3 text-xs font-semibold text-[#aa0808] bg-white border border-[#f5c2c2] rounded-lg hover:bg-[#fff0f0] transition-colors whitespace-nowrap shrink-0"
                >
                  <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ยกเลิกเชื่อม</span>
                </button>
              )}
            </div>
          </form>

          {isConnected && (
            <div className="pt-3 border-t border-[#e5e7eb] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#556b82]">
                <span>
                  ชีตปลายทาง:{' '}
                  <strong className="text-[#1d2d3e]">
                    {config.sheetName || 'Google Sheets (Webhook)'}
                  </strong>
                </span>
                {config.sheetUrl && (
                  <a
                    href={config.sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0070f2] underline"
                  >
                    <span>เปิดไฟล์ชีต</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSyncAllLocal}
                  disabled={isBusy || unsyncedCount === 0}
                  className="h-8 inline-flex items-center justify-center gap-1.5 px-2.5 text-[11px] font-semibold text-[#256f3a] bg-[#eef8f0] border border-[#b7dfc1] rounded-lg hover:bg-[#e1f3e5] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ซิงค์ค้าง ({unsyncedCount})</span>
                </button>

                <button
                  type="button"
                  onClick={onPullFromSheet}
                  disabled={isBusy}
                  className="h-8 inline-flex items-center justify-center gap-1.5 px-2.5 text-[11px] font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#0070f2] ${isBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>ดึงจาก Sheets</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3-Step Apps Script Guide */}
        <section className="lg:col-span-6 fiori-card rounded-xl p-3.5 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="space-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-[#1d2d3e]">วิธีเชื่อมใน 3 ขั้นตอน</h2>
              <p className="text-xs text-[#556b82]">
                คัดลอกโค้ด Apps Script ไปวางใน Google Sheet ของคุณครั้งเดียว
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyScript}
              className="h-8 inline-flex items-center gap-1 px-2.5 text-[11px] font-semibold text-[#0070f2] bg-[#ebf5fe] border border-[#9ecbf9] rounded-lg hover:bg-[#dcecfd] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedScript ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#256f3a]" aria-hidden="true" />
                  <span className="text-[#256f3a]">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>คัดลอกโค้ด</span>
                </>
              )}
            </button>
          </div>

          <ol className="list-decimal list-inside space-y-1 text-xs text-[#1d2d3e] leading-relaxed">
            <li>
              เปิด Google Sheet แล้วไปที่เมนู{' '}
              <span className="font-semibold">ส่วนขยาย (Extensions) → Apps Script</span>
            </li>
            <li>วางโค้ดด้านล่างแทนที่โค้ดเดิมทั้งหมด แล้วกดบันทึก</li>
            <li>
              กด <span className="font-semibold">Deploy → New deployment → Web app</span> เลือก{' '}
              <span className="font-semibold">Who has access: Anyone</span> แล้วนำ URL มาวางด้านบน
            </li>
          </ol>

          <pre className="p-3 rounded-lg bg-[#1d2d3e] text-[#f5f6f7] font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56 overflow-y-auto">
            <code>{APPS_SCRIPT_TEMPLATE}</code>
          </pre>
        </section>
      </div>
    </div>
  );
};
