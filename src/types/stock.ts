export type SyncStatus = 'local' | 'saving' | 'synced' | 'error';

export type ScanTargetField = 'batch' | 'location';

export type WorkspaceView = 'scanner' | 'summary' | 'sheet';

export interface PendingBatchItem {
  id: string;
  batch: string;
  scannedAt: string;
}

export interface StockScanRecord {
  localId: string;
  timestamp: string;
  location: string;
  batch: string;
  operator: string;
  syncStatus: SyncStatus;
  errorMessage?: string;
}

export interface SheetWebhookConfig {
  webhookUrl: string;
  sheetUrl: string;
  sheetName: string;
  operatorName: string;
}

export interface LocationSummaryRow {
  location: string;
  batchCount: number;
  uniqueBatchCount: number;
  batches: string[];
  lastTimestamp: string;
}
