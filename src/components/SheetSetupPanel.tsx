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
    <div className="space-y-4 sm:space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-xl bg-[#fff0f0] border border-[#f5c2c2] text-sm text-[#aa0808]"
        >
          <AlertCircle className="w-4 h-4 text-[#aa0808] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-4 rounded-xl bg-[#eef8f0] border border-[#b7dfc1] text-sm text-[#256f3a]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#256f3a] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Connection Configuration Card */}
        <section className="lg:col-span-6 fiori-card rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#256f3a]">
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>เชื่อมต่อ Google Sheets แบบไม่ต้องล็อกอิน</span>
            </div>
            <h2 className="text-lg font-bold text-[#1d2d3e]">ตั้งค่า Apps Script Web App</h2>
            <p className="text-sm text-[#556b82]">
              ระบบบันทึกในเครื่องอัตโนมัติทันที และส่งเข้า Google Sheets ทันทีทุกครั้งที่ยิงบาร์โค้ดเมื่อใส่ลิงก์
              Web App
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="operator-name-input" className="block text-xs font-semibold text-[#556b82] mb-1.5">
                ชื่อผู้ตรวจนับ (Operator)
              </label>
              <input
                id="operator-name-input"
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="เช่น Staff-01 หรือ คลัง A"
                className="fiori-input w-full h-12 px-3.5 text-sm rounded-xl"
              />
            </div>

            <div>
              <label htmlFor="webhook-url-input" className="block text-xs font-semibold text-[#556b82] mb-1.5">
                Google Apps Script Web App URL
              </label>
              <input
                id="webhook-url-input"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="fiori-input w-full h-12 px-3.5 text-sm font-mono rounded-xl"
              />
            </div>

            <div>
              <label htmlFor="sheet-shortcut-url" className="block text-xs font-semibold text-[#556b82] mb-1.5">
                ลิงก์ไฟล์ Google Sheets (ไม่บังคับ)
              </label>
              <input
                id="sheet-shortcut-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                className="fiori-input w-full h-12 px-3.5 text-sm font-mono rounded-xl"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 pt-2">
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold text-white bg-[#0070f2] rounded-xl hover:bg-[#0064d9] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isBusy
                    ? 'กำลังทดสอบ...'
                    : webhookUrl.trim()
                    ? 'บันทึกและทดสอบการเชื่อมต่อ'
                    : 'บันทึกชื่อผู้ตรวจนับ'}
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToScanner}
                className="min-h-[48px] px-4 text-sm font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-xl hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0"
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
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 text-sm font-semibold text-[#aa0808] bg-white border border-[#f5c2c2] rounded-xl hover:bg-[#fff0f0] transition-colors whitespace-nowrap shrink-0"
                >
                  <Unlink className="w-4 h-4" aria-hidden="true" />
                  <span>ยกเลิกเชื่อม Webhook</span>
                </button>
              )}
            </div>
          </form>

          {isConnected && (
            <div className="pt-4 border-t border-[#e5e7eb] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#556b82]">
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
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onSyncAllLocal}
                  disabled={isBusy || unsyncedCount === 0}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-[#256f3a] bg-[#eef8f0] border border-[#b7dfc1] rounded-xl hover:bg-[#e1f3e5] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  <UploadCloud className="w-4 h-4" aria-hidden="true" />
                  <span>ซิงค์รายการค้าง ({unsyncedCount})</span>
                </button>

                <button
                  type="button"
                  onClick={onPullFromSheet}
                  disabled={isBusy}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-xl hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 text-[#0070f2] ${isBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>ดึงข้อมูลจาก Sheets</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3-Step Apps Script Guide */}
        <section className="lg:col-span-6 fiori-card rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#1d2d3e]">วิธีเชื่อมใน 3 ขั้นตอน</h2>
              <p className="text-sm text-[#556b82]">
                คัดลอกโค้ด Apps Script ด้านล่างไปวางใน Google Sheet ของคุณครั้งเดียว
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyScript}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-[#0070f2] bg-[#ebf5fe] border border-[#9ecbf9] rounded-xl hover:bg-[#dcecfd] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedScript ? (
                <>
                  <Check className="w-4 h-4 text-[#256f3a]" aria-hidden="true" />
                  <span className="text-[#256f3a]">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>คัดลอกโค้ด</span>
                </>
              )}
            </button>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-sm text-[#1d2d3e] leading-relaxed">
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

          <pre className="p-3.5 rounded-xl bg-[#1d2d3e] text-[#f5f6f7] font-mono text-xs leading-relaxed overflow-x-auto max-h-64 overflow-y-auto">
            <code>{APPS_SCRIPT_TEMPLATE}</code>
          </pre>
        </section>
      </div>
    </div>
  );
};
