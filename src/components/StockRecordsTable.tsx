import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Copy,
  Check,
  Pencil,
  Trash2,
  CheckCircle2,
  Loader2,
  AlertCircle,
  RotateCcw,
  ScanBarcode,
  HardDrive,
  UploadCloud,
} from 'lucide-react';
import { LocationSummaryRow, StockScanRecord } from '../types/stock';

interface StockRecordsTableProps {
  records: StockScanRecord[];
  isWebhookConnected: boolean;
  unsyncedCount: number;
  isLoading: boolean;
  defaultTab?: 'log' | 'summary';
  onEditRecord: (record: StockScanRecord) => void;
  onDeleteRecord: (record: StockScanRecord) => void;
  onRetryRecord: (record: StockScanRecord) => void;
  onSyncAllLocal: () => Promise<void>;
  onClearAllRecords: () => void;
}

export const StockRecordsTable: React.FC<StockRecordsTableProps> = ({
  records,
  isWebhookConnected,
  unsyncedCount,
  isLoading,
  defaultTab = 'log',
  onEditRecord,
  onDeleteRecord,
  onRetryRecord,
  onSyncAllLocal,
  onClearAllRecords,
}) => {
  const [viewTab, setViewTab] = useState<'log' | 'summary'>(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [copiedTsv, setCopiedTsv] = useState(false);

  React.useEffect(() => {
    setViewTab(defaultTab);
  }, [defaultTab]);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.location) set.add(r.location);
    });
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (locationFilter !== 'ALL' && rec.location !== locationFilter) return false;
      if (!q) return true;
      return (
        rec.batch.toLowerCase().includes(q) ||
        rec.location.toLowerCase().includes(q) ||
        rec.operator.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, locationFilter]);

  const summaryRows = useMemo<LocationSummaryRow[]>(() => {
    const map = new Map<string, { batches: string[]; uniqueSet: Set<string>; lastTimestamp: string }>();
    for (const rec of filteredRecords) {
      const loc = rec.location || 'ไม่ระบุ Location';
      const existing = map.get(loc);
      if (existing) {
        existing.batches.push(rec.batch);
        existing.uniqueSet.add(rec.batch);
        if (rec.timestamp > existing.lastTimestamp) {
          existing.lastTimestamp = rec.timestamp;
        }
      } else {
        map.set(loc, {
          batches: [rec.batch],
          uniqueSet: new Set([rec.batch]),
          lastTimestamp: rec.timestamp,
        });
      }
    }
    return Array.from(map.entries())
      .map(([location, data]) => ({
        location,
        batchCount: data.batches.length,
        uniqueBatchCount: data.uniqueSet.size,
        batches: data.batches,
        lastTimestamp: data.lastTimestamp,
      }))
      .sort((a, b) => b.lastTimestamp.localeCompare(a.lastTimestamp));
  }, [filteredRecords]);

  const handleCopyForSheets = async () => {
    const clean = (v: string | number) => String(v ?? '').replace(/\t|\r?\n/g, ' ');
    let tsv = '';
    if (viewTab === 'log') {
      tsv += 'Timestamp\tLocation\tBatch\tOperator\n';
      filteredRecords.forEach((r) => {
        tsv += [r.timestamp, r.location, r.batch, r.operator].map(clean).join('\t') + '\n';
      });
    } else {
      tsv += 'Location\tBatchCount\tUniqueBatches\tLastScanned\n';
      summaryRows.forEach((s) => {
        tsv +=
          [s.location, s.batchCount, s.uniqueBatchCount, s.lastTimestamp].map(clean).join('\t') +
          '\n';
      });
    }

    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      window.setTimeout(() => setCopiedTsv(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleExportCsv = () => {
    const escapeCell = (value: string | number) => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    let csvContent = '\uFEFF';
    if (viewTab === 'log') {
      csvContent += 'Timestamp,Location,Batch,Operator\n';
      filteredRecords.forEach((r) => {
        csvContent +=
          [r.timestamp, r.location, r.batch, r.operator].map(escapeCell).join(',') + '\n';
      });
    } else {
      csvContent += 'Location,BatchCount,UniqueBatches,LastScanned\n';
      summaryRows.forEach((s) => {
        csvContent +=
          [s.location, s.batchCount, s.uniqueBatchCount, s.lastTimestamp]
            .map(escapeCell)
            .join(',') + '\n';
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-batch-location-${viewTab}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderStatusIndicator = (rec: StockScanRecord) => {
    if (rec.syncStatus === 'synced') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#256f3a]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>ซิงค์ Sheets แล้ว</span>
        </span>
      );
    }
    if (rec.syncStatus === 'local') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#556b82]">
          <HardDrive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>บันทึกในเครื่อง</span>
        </span>
      );
    }
    if (rec.syncStatus === 'saving') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#e76500]">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          <span>กำลังส่ง...</span>
        </span>
      );
    }
    return (
      <div className="inline-flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#aa0808]"
          title={rec.errorMessage}
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>ส่งไม่สำเร็จ</span>
        </span>
        <button
          type="button"
          onClick={() => onRetryRecord(rec)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#aa0808] underline"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>ลองใหม่</span>
        </button>
      </div>
    );
  };

  return (
    <section className="fiori-card rounded-2xl overflow-hidden">
      {/* SAP Fiori List Report Filter & Action Bar */}
      <div className="p-4 sm:p-5 border-b border-[#e5e7eb] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:inline-flex p-1 bg-[#eff1f2] rounded-xl border border-[#d9dcdf]">
            <button
              type="button"
              onClick={() => setViewTab('log')}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                viewTab === 'log'
                  ? 'bg-white text-[#0070f2] shadow-xs'
                  : 'text-[#556b82] hover:text-[#1d2d3e]'
              }`}
            >
              รายการที่บันทึก ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setViewTab('summary')}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                viewTab === 'summary'
                  ? 'bg-white text-[#0070f2] shadow-xs'
                  : 'text-[#556b82] hover:text-[#1d2d3e]'
              }`}
            >
              สรุปตาม Location ({summaryRows.length})
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            {isWebhookConnected && unsyncedCount > 0 && (
              <button
                type="button"
                onClick={onSyncAllLocal}
                disabled={isLoading}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#256f3a] bg-[#eef8f0] border border-[#b7dfc1] rounded-lg hover:bg-[#e1f3e5] transition-colors whitespace-nowrap shrink-0"
              >
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
                <span>ซิงค์ Sheets ({unsyncedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyForSheets}
              disabled={filteredRecords.length === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              {copiedTsv ? (
                <>
                  <Check className="w-4 h-4 text-[#256f3a]" aria-hidden="true" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#0070f2]" aria-hidden="true" />
                  <span>คัดลอกวาง Sheets</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#1d2d3e] bg-white border border-[#bcc3ca] rounded-lg hover:bg-[#f5f6f7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Download className="w-4 h-4 text-[#0070f2]" aria-hidden="true" />
              <span>CSV</span>
            </button>

            {records.length > 0 && (
              <button
                type="button"
                onClick={onClearAllRecords}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#aa0808] bg-white border border-[#f5c2c2] rounded-lg hover:bg-[#fff0f0] transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>ล้าง</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Location Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-8 relative">
            <Search
              className="w-4 h-4 text-[#556b82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา Batch หรือ Location..."
              className="fiori-input w-full h-11 pl-10 pr-3.5 text-sm rounded-xl"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              aria-label="กรองตาม Location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="fiori-input w-full h-11 px-3 text-xs sm:text-sm rounded-xl"
            >
              <option value="ALL">ทุก Location</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  Location: {loc}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Data Views */}
      {isLoading ? (
        <div className="p-5 space-y-3" aria-label="กำลังโหลดข้อมูล">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 w-full rounded-xl bg-[#eff1f2] animate-pulse" />
          ))}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="py-12 px-5 text-center space-y-2">
          <ScanBarcode className="w-8 h-8 text-[#a9b4be] mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1d2d3e]">
            {records.length === 0 ? 'ยังไม่มีรายการที่บันทึก' : 'ไม่พบรายการที่ตรงกับคำค้นหา'}
          </p>
          <p className="text-xs text-[#556b82] max-w-sm mx-auto">
            {records.length === 0
              ? 'สแกน Batch สะสมไว้ด้านบน เมื่อครบแล้วสแกน Location เพื่อบันทึกลงฐานข้อมูลทันที'
              : 'ลองล้างคำค้นหาหรือเลือกทุก Location'}
          </p>
        </div>
      ) : (
        <>
          {/* MOBILE VIEW: SAP Fiori Object List Items (< md) */}
          <div className="md:hidden divide-y divide-[#e5e7eb]">
            {viewTab === 'log'
              ? filteredRecords.map((rec) => (
                  <article key={rec.localId} className="px-4 py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono text-[15px] font-bold text-[#1d2d3e] break-all">
                          {rec.batch}
                        </div>
                        <div className="mt-0.5 text-xs text-[#556b82]">
                          Location:{' '}
                          <span className="font-mono font-semibold text-[#0070f2]">
                            {rec.location}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[#556b82] shrink-0">
                        {rec.timestamp.slice(5, 16) || rec.timestamp}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div>{renderStatusIndicator(rec)}</div>
                      <div className="flex items-center gap-1 -mr-2 shrink-0">
                        <button
                          type="button"
                          disabled={rec.syncStatus === 'saving'}
                          onClick={() => onEditRecord(rec)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#0070f2] hover:bg-[#ebf5fe] rounded-xl transition-colors disabled:opacity-30"
                          aria-label={`แก้ไข Batch ${rec.batch}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={rec.syncStatus === 'saving'}
                          onClick={() => onDeleteRecord(rec)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#aa0808] hover:bg-[#fff0f0] rounded-xl transition-colors disabled:opacity-30"
                          aria-label={`ลบ Batch ${rec.batch}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              : summaryRows.map((row) => (
                  <article key={row.location} className="px-4 py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono text-[15px] font-bold text-[#0070f2]">
                          {row.location}
                        </div>
                        <div className="mt-0.5 text-xs text-[#556b82] font-mono truncate">
                          {row.batches.slice(0, 4).join(' · ')}
                          {row.batches.length > 4 ? ` +${row.batches.length - 4}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-lg font-bold tabular-nums text-[#256f3a]">
                          {row.batchCount.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-[#556b82]">Batch</div>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#556b82]">
                      บันทึกล่าสุด: {row.lastTimestamp || '—'}
                    </div>
                  </article>
                ))}
          </div>

          {/* DESKTOP VIEW: SAP Fiori Analytical Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            {viewTab === 'log' ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#d9dcdf] bg-[#f5f6f7] text-xs font-semibold text-[#556b82]">
                    <th className="py-3 pl-5 pr-3 w-14">#</th>
                    <th className="py-3 px-3 whitespace-nowrap">เวลาบันทึก</th>
                    <th className="py-3 px-3">Location</th>
                    <th className="py-3 px-3">Batch</th>
                    <th className="py-3 px-3 whitespace-nowrap">สถานะ</th>
                    <th className="py-3 pl-3 pr-5 text-right w-24">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] text-sm">
                  {filteredRecords.map((rec, index) => (
                    <tr key={rec.localId} className="hover:bg-[#f5f9ff] transition-colors">
                      <td className="py-3 pl-5 pr-3 font-mono text-xs tabular-nums text-[#556b82]">
                        {filteredRecords.length - index}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#556b82] whitespace-nowrap">
                        {rec.timestamp || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-[#0070f2] whitespace-nowrap">
                        {rec.location}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-[#1d2d3e] whitespace-nowrap">
                        {rec.batch}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{renderStatusIndicator(rec)}</td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={rec.syncStatus === 'saving'}
                            onClick={() => onEditRecord(rec)}
                            className="p-2 text-[#0070f2] hover:bg-[#ebf5fe] rounded-lg transition-colors disabled:opacity-30"
                            aria-label={`แก้ไข Batch ${rec.batch}`}
                            title="แก้ไขรายการ"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={rec.syncStatus === 'saving'}
                            onClick={() => onDeleteRecord(rec)}
                            className="p-2 text-[#aa0808] hover:bg-[#fff0f0] rounded-lg transition-colors disabled:opacity-30"
                            aria-label={`ลบ Batch ${rec.batch}`}
                            title="ลบรายการ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#d9dcdf] bg-[#f5f6f7] text-xs font-semibold text-[#556b82]">
                    <th className="py-3 pl-5 pr-3">Location</th>
                    <th className="py-3 px-3">รายการ Batch ล่าสุด</th>
                    <th className="py-3 px-3 text-right">จำนวน Batch ทั้งหมด</th>
                    <th className="py-3 pl-3 pr-5 text-right">บันทึกล่าสุด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] text-sm">
                  {summaryRows.map((row) => (
                    <tr key={row.location} className="hover:bg-[#f5f9ff] transition-colors">
                      <td className="py-3 pl-5 pr-3 font-mono font-bold text-[#0070f2] whitespace-nowrap">
                        {row.location}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-[#1d2d3e] max-w-md truncate">
                        {row.batches.slice(0, 6).join(' · ')}
                        {row.batches.length > 6 ? ` (+${row.batches.length - 6})` : ''}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold tabular-nums text-right text-[#256f3a]">
                        {row.batchCount.toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 pr-5 font-mono text-xs tabular-nums text-right text-[#556b82] whitespace-nowrap">
                        {row.lastTimestamp || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
};
