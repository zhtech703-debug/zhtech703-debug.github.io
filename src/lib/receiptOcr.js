let workerPromise = null;
let workerLang = '';
let workerCore = '';

async function getWorker(onProgress, lang = 'ind+eng', coreName = 'tesseract-core-simd-lstm.wasm.js') {
  if (workerPromise && workerLang === lang && workerCore === coreName) return workerPromise;
  if (workerPromise) {
    try { (await workerPromise).terminate?.(); } catch {}
    workerPromise = null;
    workerLang = '';
    workerCore = '';
  }
  workerPromise = (async () => {
    const { createWorker } = await import('tesseract.js');
    onProgress?.(`Menyiapkan OCR (${lang})...`);
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    const root = `${window.location.origin}${base}`;
    const worker = await createWorker(lang, 1, {
      workerPath: `${root}tesseract/worker.min.js`,
      corePath: `${root}tesseract/${coreName}`,
      // Uncompressed .traineddata: Android packaging auto-gunzips *.gz assets
      // (and strips the .gz suffix), which breaks OCR only in the APK. Raw files
      // work identically on web and Android.
      langPath: `${root}tesseract/lang-data`,
      gzip: false,
      logger: (m) => {
        if (onProgress && m?.status) {
          const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : null;
          onProgress(pct != null ? `${m.status} ${pct}%` : m.status);
        }
      },
    });
    workerLang = lang;
    workerCore = coreName;
    return worker;
  })().catch((err) => {
    workerPromise = null;
    workerLang = '';
    workerCore = '';
    throw err;
  });
  return workerPromise;
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label || 'OCR timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function preprocessImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      const c = Math.min(255, Math.max(0, (g - 128) * 1.2 + 128));
      d[i] = d[i + 1] = d[i + 2] = c;
    }
    ctx.putImageData(img, 0, 0);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    return blob || file;
  } catch {
    return file;
  }
}

export async function recognizeReceipt(file, onProgress) {
  onProgress?.('Menyiapkan gambar...');
  const input = await preprocessImage(file);
  let lastErr;
  // Prefer non-SIMD core for widest Android WebView compatibility; SIMD as fallback/alt.
  const cores = ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'];
  for (const coreName of cores) {
    for (const lang of ['ind+eng', 'eng']) {
      try {
        const worker = await withTimeout(getWorker(onProgress, lang, coreName), 45000, 'OCR lama menyiapkan engine. Coba ulang.');
        onProgress?.('Membaca teks struk...');
        const { data } = await withTimeout(worker.recognize(input), 90000, 'OCR terlalu lama. Coba foto lebih jelas/terang.');
        const text = String(data?.text || '');
        const parsed = parseReceiptText(text);
        // if result is too empty, try next language
        if (lang === 'ind+eng' && !parsed.amount && !parsed.name && text.trim().length < 8) {
          lastErr = new Error('Hasil OCR kosong');
          continue;
        }
        return { text, parsed };
      } catch (err) {
        lastErr = err;
        // reset worker so next attempt can recreate (do NOT await a hanging workerPromise)
        const pending = workerPromise;
        workerPromise = null;
        workerLang = '';
        workerCore = '';
        if (pending) {
          Promise.resolve(pending).then((w) => { try { w?.terminate?.(); } catch {} }).catch(() => {});
        }
        console.warn('OCR attempt failed', { coreName, lang }, err);
        // Asset missing (404) is not fixable by switching language/core.
        if (/network error while fetching|failed to fetch|404/i.test(String(err?.message || ''))) {
          throw new Error(`Aset OCR tidak ditemukan di aplikasi (${lang}). Pasang ulang APK terbaru.`);
        }
        // If engine init timed out, don't retry same core with another lang.
        if (/menyiapkan engine|timeout/i.test(String(err?.message || ''))) break;
      }
    }
  }
  throw lastErr || new Error('Gagal membaca struk');
}

function normalizeNumber(raw) {
  if (!raw) return 0;
  let s = String(raw).trim().toLowerCase();
  s = s.replace(/rp/g, '').replace(/\s/g, '');
  if (/,(\d{2})$/.test(s) && /\./.test(s)) {
    s = s.replace(/\./g, '').replace(/,\d{2}$/, '');
  } else {
    s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
    s = s.replace(/[.,]\d{2}$/, '');
  }
  const digits = s.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits);
}

function parseDate(text) {
  const patterns = [
    /\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/,
    /\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/,
    /\b(\d{1,2})\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\w*[\s,]+(\d{2,4})\b/i,
  ];
  const months = {jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    let y, mo, d;
    if (m[1].length === 4) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if (isNaN(Number(m[2]))) { d = +m[1]; mo = months[String(m[2]).slice(0,3).toLowerCase()] || 0; y = +m[3]; if (y < 100) y += 2000; }
    else { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    if (y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const dt = new Date(y, mo - 1, d, 12, 0, 0);
      if (!Number.isNaN(dt.getTime())) return dt;
    }
  }
  return null;
}

function parseAmount(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const candidates = [];
  const totalRe = /(total\s*bayar|total|jumlah|grand\s*total|bayar|amount|tagihan|nominal|tunai|cash|debit|subtotal|sub\s*total)\s*[:=]?\s*(rp\s*)?([0-9][0-9.,\s]{2,})/i;
  for (const line of lines) {
    const m = line.match(totalRe);
    if (m) {
      const n = normalizeNumber(m[3]);
      if (n >= 100 && n <= 1000000000) candidates.push({ n, score: 120 + (/(grand\s*total|total\s*bayar|jumlah|nominal|bayar)/i.test(m[1]) ? 20 : 0) });
    }
  }
  const moneyRe = /(rp\s*)?([0-9]{1,3}(?:[.,\s][0-9]{3})+(?:[.,]\d{2})?|[0-9]{4,})/gi;
  let m;
  const allText = String(text || '');
  while ((m = moneyRe.exec(allText))) {
    const n = normalizeNumber(m[2]);
    if (n >= 500 && n <= 1000000000) candidates.push({ n, score: n > 100000 ? 8 : 2 });
  }
  if (!candidates.length) return 0;
  candidates.sort((a, b) => b.score - a.score || b.n - a.n);
  return candidates[0].n;
}

function parseMerchant(text) {
  const rawLines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lines = rawLines.map((l) => l.replace(/[^\p{L}\p{N}\s&.'\-]/gu, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const skip = /^(struk|receipt|nota|invoice|bon|kasir|cashier|no\.|telp|phone|alamat|jl\.|jalan|tanggal|date|waktu|time|npwp|www\.|http|terima kasih|thank|bukti|transfer|berhasil|sukses|bank|bsi|bca|bri|bni|mandiri|cimb|muamalat|permata|danamon|ocbc|btpn)/i;
  const labelRe = /^(nama\s*penerima|penerima|nama\s*tujuan|tujuan|ke|kepada|nama|merchant|toko|nama\s*toko)\s*[:\-]\s*(.+)$/i;
  const labelOnlyRe = /^(nama\s*penerima|penerima|nama\s*tujuan|tujuan|ke|kepada|merchant|toko|nama\s*toko)$/i;
  const labelStartRe = /^(nama\s*penerima|penerima|nama\s*tujuan|tujuan)\b/i;

  // 1) "Label: value" on same line.
  for (const line of lines) {
    const m = line.match(labelRe);
    if (!m) continue;
    const val = m[2].trim();
    const letters = (val.match(/\p{L}/gu) || []).length;
    if (letters >= 3 && val.length <= 60 && !/^\d+$/.test(val) && !/bank|indonesia|rekening|nomor/i.test(val)) return val;
  }

  // 2) Label line then value line.
  for (let i = 0; i < lines.length - 1; i++) {
    if (labelOnlyRe.test(lines[i])) {
      const val = lines[i + 1].trim();
      const letters = (val.match(/\p{L}/gu) || []).length;
      if (letters >= 3 && val.length <= 60 && !/^\d+$/.test(val)) return val;
    }
  }

  // 3) BYOND/BSI style: value line then "Nama Penerima ..." label line.
  for (let i = 0; i < lines.length - 1; i++) {
    if (!labelStartRe.test(lines[i + 1])) continue;
    const val = lines[i].trim();
    if (val.length < 3 || val.length > 50) continue;
    if (/^\d+[\/\-\.\s\d:+]*$/.test(val)) continue;
    if (/^(nominal|total|jumlah|biaya|rp\b|no\.|rekening|bank|transfer|berhasil|sukses)/i.test(val)) continue;
    const letters = (val.match(/\p{L}/gu) || []).length;
    if (letters < 3) continue;
    return val;
  }

  // 4) Fallback.
  for (const line of lines.slice(0, 12)) {
    if (line.length < 3 || line.length > 40) continue;
    if (skip.test(line)) continue;
    if (/\bby\s+(bsi|bca|bri|bni|mandiri|blu|jago)\b/i.test(line)) continue;
    if (/^\d+[\/\-\.\s\d:]*$/.test(line)) continue;
    if (/^(total|jumlah|subtotal|tax|ppn|diskon|disc|change|kembali|nominal|saldo|no\.?\s*ref|referensi|berita|catatan|rekening|bank|nama\s*penerima|penerima)/i.test(line)) continue;
    const letters = (line.match(/\p{L}/gu) || []).length;
    if (letters < 3) continue;
    return line;
  }
  return '';
}

function parseNote(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(berita|catatan|keterangan|deskripsi|pesan)\s*[:\-]\s*(.+)$/i);
    if (m && m[2].trim().length >= 2) return m[2].trim().slice(0, 120);
  }
  // "Catatan pinjaman" (no colon)
  for (const line of lines) {
    const m = line.match(/^(berita|catatan|keterangan|deskripsi|pesan)\s+(.+)$/i);
    if (m && m[2].trim().length >= 2 && !/^(transfer|penerima|tujuan|sumber)$/i.test(m[2].trim())) return m[2].trim().slice(0, 120);
  }
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^(berita|catatan|keterangan|deskripsi|pesan)$/i.test(lines[i])) {
      const val = lines[i + 1].trim();
      if (val.length >= 2 && !/^(nominal|tanggal|penerima|tujuan|bank|no\.?\s*ref|referensi)$/i.test(val)) return val.slice(0, 120);
    }
  }
  return '';
}

export function parseReceiptText(text) {
  const clean = String(text || '');
  const amount = parseAmount(clean);
  const date = parseDate(clean);
  const name = parseMerchant(clean);
  const note = parseNote(clean);
  return { amount, date, name, note };
}
