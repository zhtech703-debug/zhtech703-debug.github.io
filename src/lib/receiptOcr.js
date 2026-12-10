let workerPromise = null;

async function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('ind+eng', 1, {
        logger: (m) => {
          if (onProgress && m?.status) {
            const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : null;
            onProgress(pct != null ? `${m.status} ${pct}%` : m.status);
          }
        },
      });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export async function recognizeReceipt(file, onProgress) {
  const worker = await getWorker(onProgress);
  const { data } = await worker.recognize(file);
  const text = String(data?.text || '');
  return { text, parsed: parseReceiptText(text) };
}

function normalizeNumber(raw) {
  if (!raw) return 0;
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits);
}

function parseDate(text) {
  const patterns = [
    /\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/,
    /\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    let y, mo, d;
    if (m[1].length === 4) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    if (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const dt = new Date(y, mo - 1, d, 12, 0, 0);
      if (!Number.isNaN(dt.getTime())) return dt;
    }
  }
  return null;
}

function parseAmount(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const candidates = [];
  const totalRe = /(total|jumlah|grand\s*total|bayar|amount|tagihan|subtotal|sub\s*total)\D{0,20}(rp\s*)?([0-9][0-9.,\s]{2,})/i;
  for (const line of lines) {
    const m = line.match(totalRe);
    if (m) {
      const n = normalizeNumber(m[3]);
      if (n >= 100 && n <= 1000000000) candidates.push({ n, score: 100 + Math.min(line.length, 30) });
    }
  }
  // fallback: any currency-like number
  const moneyRe = /(rp\s*)?([0-9]{1,3}(?:[.,\s][0-9]{3})+|[0-9]{4,})/gi;
  let m;
  while ((m = moneyRe.exec(text))) {
    const n = normalizeNumber(m[2]);
    if (n >= 500 && n <= 1000000000) candidates.push({ n, score: n > 100000 ? 5 : 1 });
  }
  if (!candidates.length) return 0;
  // prefer explicit total, else largest plausible amount
  candidates.sort((a, b) => b.score - a.score || b.n - a.n);
  return candidates[0].n;
}

function parseMerchant(text) {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/[^\p{L}\p{N}\s&.'-]/gu, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const skip = /^(struk|receipt|nota|invoice|bon|kasir|cashier|no\.|telp|phone|alamat|jl\.|jalan|tanggal|date|waktu|time|npwp)/i;
  for (const line of lines.slice(0, 6)) {
    if (line.length < 3 || line.length > 40) continue;
    if (skip.test(line)) continue;
    if (/^\d+[\/\-\.\s\d:]*$/.test(line)) continue;
    return line;
  }
  return '';
}

export function parseReceiptText(text) {
  const amount = parseAmount(text || '');
  const date = parseDate(text || '');
  const name = parseMerchant(text || '');
  return { amount, date, name };
}
