import { SheetWebhookConfig, StockScanRecord } from '../types/stock';

export const STOCK_SHEET_HEADERS = ['ID', 'Timestamp', 'Location', 'Batch', 'Operator'];

export const APPS_SCRIPT_TEMPLATE = `function getTargetSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('StockCount') || ss.insertSheet('StockCount');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', 'Timestamp', 'Location', 'Batch', 'Operator']);
    sheet.setFrozenRows(1);
    sheet.getRange('A1:E1').setFontWeight('bold').setBackground('#0070f2').setFontColor('#ffffff');
    sheet.getRange('C:D').setNumberFormat('@');
  }
  return sheet;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var sheet = getTargetSheet_();
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (!r[2] && !r[3]) continue;
    rows.push({
      localId: String(r[0] || 'R' + (i + 1)),
      timestamp: String(r[1] || ''),
      location: String(r[2] || ''),
      batch: String(r[3] || ''),
      operator: String(r[4] || '')
    });
  }
  return jsonOut_({
    ok: true,
    sheetName: sheet.getParent().getName() + ' / ' + sheet.getName(),
    rows: rows.reverse()
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    var sheet = getTargetSheet_();
    var action = body.action || 'append';

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        sheetName: sheet.getParent().getName() + ' / ' + sheet.getName()
      });
    }

    if (action === 'append') {
      var list = Array.isArray(body.records) ? body.records : (body.record ? [body.record] : []);
      if (list.length === 0) {
        return jsonOut_({ ok: false, error: 'No records provided' });
      }
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 3, list.length, 2).setNumberFormat('@');
      var values = list.map(function (rec) {
        return [
          String(rec.localId || ''),
          String(rec.timestamp || ''),
          String(rec.location || ''),
          String(rec.batch || ''),
          String(rec.operator || '')
        ];
      });
      sheet.getRange(startRow, 1, values.length, 5).setValues(values);
      return jsonOut_({ ok: true, count: values.length });
    }

    if (action === 'update' || action === 'delete') {
      var targetId = String(body.localId || (body.record && body.record.localId) || '');
      var data = sheet.getDataRange().getValues();
      for (var i = data.length - 1; i >= 1; i--) {
        if (String(data[i][0]) === targetId) {
          if (action === 'delete') {
            sheet.deleteRow(i + 1);
            return jsonOut_({ ok: true, deleted: true });
          }
          var u = body.record || {};
          sheet.getRange(i + 1, 3, 1, 2).setNumberFormat('@');
          sheet.getRange(i + 1, 1, 1, 5).setValues([[
            String(u.localId || targetId),
            String(u.timestamp || ''),
            String(u.location || ''),
            String(u.batch || ''),
            String(u.operator || '')
          ]]);
          return jsonOut_({ ok: true, updated: true });
        }
      }
      return jsonOut_({ ok: false, error: 'Record not found in sheet' });
    }

    return jsonOut_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}`;

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function postToWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; sheetName?: string; error?: string }> {
  const res = await fetch(webhookUrl.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Webhook ตอบกลับรหัสข้อผิดพลาด (${res.status})`);
  }

  const text = await res.text();
  try {
    const json = JSON.parse(text);
    if (json && json.ok === false) {
      throw new Error(json.error || 'Google Sheets ปฏิเสธการบันทึกข้อมูล');
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.message !== 'Unexpected token' && !text.trim().startsWith('<')) {
      throw err;
    }
    if (text.trim().toLowerCase().includes('error') || text.trim().startsWith('<!DOCTYPE')) {
      throw new Error(
        'ไม่สามารถอ่านผลลัพธ์ JSON จาก Apps Script ได้ กรุณาตรวจสอบว่าตั้งค่าสิทธิ์ Web App เป็น "ทุกคน (Anyone)"'
      );
    }
    return { ok: true };
  }
}

export async function testWebhookConnection(
  webhookUrl: string
): Promise<{ sheetName: string }> {
  const data = await postToWebhook(webhookUrl, { action: 'ping' });
  return { sheetName: data.sheetName || 'Google Sheets (เชื่อมต่อแล้ว)' };
}

export async function appendRecordsToWebhook(
  webhookUrl: string,
  records: StockScanRecord[]
): Promise<void> {
  if (records.length === 0) return;
  await postToWebhook(webhookUrl, {
    action: 'append',
    records: records.map((record) => ({
      localId: record.localId,
      timestamp: record.timestamp,
      location: record.location,
      batch: record.batch,
      operator: record.operator,
    })),
  });
}

export async function updateRecordInWebhook(
  webhookUrl: string,
  record: StockScanRecord
): Promise<void> {
  await postToWebhook(webhookUrl, {
    action: 'update',
    localId: record.localId,
    record: {
      localId: record.localId,
      timestamp: record.timestamp,
      location: record.location,
      batch: record.batch,
      operator: record.operator,
    },
  });
}

export async function deleteRecordInWebhook(
  webhookUrl: string,
  localId: string
): Promise<void> {
  await postToWebhook(webhookUrl, {
    action: 'delete',
    localId,
  });
}

export async function fetchRowsFromWebhook(
  webhookUrl: string
): Promise<{ sheetName?: string; records: StockScanRecord[] }> {
  const res = await fetch(webhookUrl.trim(), { method: 'GET' });
  if (!res.ok) {
    throw new Error(`ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ (${res.status})`);
  }
  const data = await res.json();
  if (!data?.ok || !Array.isArray(data.rows)) {
    throw new Error(data?.error || 'รูปแบบข้อมูลจาก Apps Script ไม่ถูกต้อง');
  }

  const records: StockScanRecord[] = data.rows.map(
    (r: Partial<StockScanRecord>, idx: number) => ({
      localId: String(r.localId || generateShortId() || `R${idx + 1}`),
      timestamp: String(r.timestamp || ''),
      location: String(r.location || ''),
      batch: String(r.batch || ''),
      operator: String(r.operator || ''),
      syncStatus: 'synced' as const,
    })
  );

  return {
    sheetName: data.sheetName,
    records,
  };
}

let shortIdSeq = Math.floor(Math.random() * 1296);

export function generateShortId(): string {
  shortIdSeq = (shortIdSeq + 1) % 1296;
  const timePart = Math.floor(Date.now() / 100)
    .toString(36)
    .slice(-4)
    .padStart(4, '0');
  const seqPart = shortIdSeq.toString(36).padStart(2, '0');
  return (timePart + seqPart).toUpperCase();
}

export function formatLocalTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export const DEFAULT_WEBHOOK_CONFIG: SheetWebhookConfig = {
  webhookUrl: '',
  sheetUrl: '',
  sheetName: '',
  operatorName: 'Staff',
};
