import { unzipSync } from "fflate";
import { parseAmount, parseDate } from "./csv.js";

/**
 * Parser rekap kas 6 kolom (tanggal, judul, kategori/pos, pemasukan,
 * pengeluaran, keterangan). Semua pemrosesan lokal: modul ini hanya membaca
 * byte yang diberikan pemanggil, tidak pernah membuka file sendiri.
 */

const HEADER_SCAN_LIMIT = 30;
const COLUMN_ALIASES = {
  date: ["tanggal", "tgl", "date"],
  name: ["judul", "uraian", "nama", "name"],
  pos: ["kategori", "pos", "category"],
  income: ["pemasukan", "masuk", "kredit", "income"],
  expense: ["pengeluaran", "keluar", "debit", "expense"],
  note: ["keterangan", "catatan", "note", "memo"],
};
const MAX_SERIAL = 2958465;

function normalizeHeader(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function decodeXml(text) {
  return String(text).replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,
    (match, entity) => {
      if (entity === "amp") return "&";
      if (entity === "lt") return "<";
      if (entity === "gt") return ">";
      if (entity === "quot") return '"';
      if (entity === "apos") return "'";
      const code = entity.startsWith("#x")
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    },
  );
}

function textContent(xml) {
  const parts = [];
  const pattern = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let match = pattern.exec(xml);
  while (match) {
    parts.push(decodeXml(match[1]));
    match = pattern.exec(xml);
  }
  return parts.join("");
}

function columnIndexFromRef(reference) {
  const letters = String(reference ?? "").match(/^[A-Z]+/i);
  if (!letters) return -1;
  let index = 0;
  for (const letter of letters[0].toUpperCase()) {
    index = index * 26 + (letter.charCodeAt(0) - 64);
  }
  return index - 1;
}

function readSharedStrings(files) {
  const file = files["xl/sharedStrings.xml"];
  if (!file) return [];

  const xml = new TextDecoder().decode(file);
  const strings = [];
  const pattern = /<si>([\s\S]*?)<\/si>/g;
  let match = pattern.exec(xml);
  while (match) {
    strings.push(textContent(match[1]));
    match = pattern.exec(xml);
  }
  return strings;
}

function findWorksheetPath(files) {
  const fallback = "xl/worksheets/sheet1.xml";
  const workbook = files["xl/workbook.xml"];
  const relationships = files["xl/_rels/workbook.xml.rels"];
  if (!workbook || !relationships) return fallback;

  const sheetsXml = decodeXml(new TextDecoder().decode(workbook));
  const sheet = /<sheet\b[^>]*>/.exec(sheetsXml);
  const relationshipId = sheet?.[0].match(/r:id="([^"]+)"/)?.[1];
  if (!relationshipId) return fallback;

  const relsXml = decodeXml(new TextDecoder().decode(relationships));
  const relsPattern = /<Relationship\b[^>]*>/g;
  let match = relsPattern.exec(relsXml);
  while (match) {
    const id = match[0].match(/Id="([^"]+)"/)?.[1];
    const target = match[0].match(/Target="([^"]+)"/)?.[1];
    if (id === relationshipId && target) {
      return `xl/${target.replace(/^\/?xl\//, "").replace(/^\/+/, "")}`;
    }
    match = relsPattern.exec(relsXml);
  }
  return fallback;
}

function parseSheetRows(xml, sharedStrings) {
  const rows = [];
  const rowPattern = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;
  let rowMatch = rowPattern.exec(xml);

  while (rowMatch) {
    const cells = [];
    const cellPattern = /<c\b[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch = cellPattern.exec(rowMatch[1] ?? "");

    while (cellMatch) {
      const attributes = cellMatch[0].slice(0, cellMatch[0].indexOf(">") + 1);
      const reference = attributes.match(/r="([^"]+)"/)?.[1];
      const type = attributes.match(/t="([^"]+)"/)?.[1];
      const body = cellMatch[1] ?? "";
      const rawValue = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let index = columnIndexFromRef(reference);
      if (index < 0) index = cells.length;

      let value = "";
      if (type === "s") {
        value = sharedStrings[Number(rawValue)] ?? "";
      } else if (type === "inlineStr") {
        value = textContent(body);
      } else if (type === "str") {
        value = decodeXml(rawValue ?? "");
      } else if (rawValue !== undefined) {
        const numeric = Number(rawValue);
        value = Number.isFinite(numeric) ? numeric : decodeXml(rawValue);
      }

      while (cells.length < index) cells.push("");
      cells[index] = value;
      cellMatch = cellPattern.exec(rowMatch[1] ?? "");
    }

    rows.push(cells);
    rowMatch = rowPattern.exec(xml);
  }

  return rows;
}

function readXlsxRows(bytes) {
  const files = unzipSync(bytes);
  const sharedStrings = readSharedStrings(files);
  const sheetFile =
    files[findWorksheetPath(files)] ?? files["xl/worksheets/sheet1.xml"];
  if (!sheetFile) {
    throw new Error("Worksheet XLSX tidak ditemukan");
  }
  return parseSheetRows(new TextDecoder().decode(sheetFile), sharedStrings);
}

function detectDelimiter(text) {
  const firstLines = String(text ?? "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 30);
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestScore = -1;
  for (const delimiter of candidates) {
    let score = 0;
    for (const line of firstLines) {
      let inQuotes = false;
      let count = 1;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delimiter) count += 1;
      }
      if (count > 1) score += count;
    }
    if (score > bestScore) {
      bestScore = score;
      best = delimiter;
    }
  }
  return best;
}

function parseCsvRaw(text) {
  const clean = String(text ?? "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(clean);
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((cell) => String(cell).trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => String(cell).trim() !== "")) rows.push(row);
  }
  return rows;
}

function readCsvRows(bytes) {
  const text = new TextDecoder("utf-8").decode(bytes);
  return parseCsvRaw(text);
}

export function readRekapTable({ fileName, bytes }) {
  const name = String(fileName ?? "").toLowerCase();
  const rows = name.endsWith(".xlsx") ? readXlsxRows(bytes) : readCsvRows(bytes);
  return { rows, rowCount: rows.length };
}

/** Deteksi baris header rekap dan posisi keenam kolomnya. */
export function findRekapHeader(rows) {
  let best = null;

  (rows ?? []).slice(0, HEADER_SCAN_LIMIT).forEach((row, index) => {
    const columns = {
      date: -1,
      name: -1,
      pos: -1,
      income: -1,
      expense: -1,
      note: -1,
    };

    (row ?? []).forEach((cell, cellIndex) => {
      const key = normalizeHeader(cell);
      if (!key) return;
      const role = Object.entries(COLUMN_ALIASES).find(
        ([column, aliases]) => columns[column] === -1 && aliases.includes(key),
      );
      if (role) columns[role[0]] = cellIndex;
    });

    const score = Object.values(columns).filter((value) => value >= 0).length;
    if (
      columns.date < 0 ||
      (columns.income < 0 && columns.expense < 0) ||
      score < 4
    ) {
      return;
    }
    if (!best || score > best.score) {
      best = { index, columns, score };
    }
  });

  return best ? { index: best.index, columns: best.columns } : null;
}

/** Tebak kategori aplikasi dari judul dan pos. */
export function guessPosCategory(name, pos) {
  const text = `${name ?? ""} ${pos ?? ""}`.toLowerCase();

  if (/(kopi|fooding|food|makan|catering|roti|kue)/.test(text)) return "makan";
  if (/(jamuan|entertain)/.test(text)) return "hiburan";
  if (/(service kendaraan|bbm|bensin|parkir|transport)/.test(text)) {
    return "transport";
  }
  return "belanja";
}

/** Serial tanggal Excel 1900 menjadi Date lokal pada hari yang sama. */
export function excelSerialToDate(serial) {
  const value = Number(serial);
  if (!Number.isFinite(value) || value < 1 || value > MAX_SERIAL) return null;

  const days = Math.floor(value);
  const epoch = days < 61 ? Date.UTC(1899, 11, 31) : Date.UTC(1899, 11, 30);
  const utc = new Date(epoch + days * 86400000);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

function isBlankRow(row) {
  return !(row ?? []).some((cell) => String(cell ?? "").trim() !== "");
}

/**
 * Ubah baris rekap menjadi kandidat transaksi. Setiap baris tidak valid diberi
 * alasan agar bisa ditampilkan di pratinjau impor.
 */
export function buildRekapRows({
  rows,
  headerIndex,
  index,
  columns,
  categoryMode = "auto",
  defaultCategory = "belanja",
}) {
  const start = headerIndex ?? index;
  if (!columns || start === null || start === undefined) return [];

  const cell = (row, column) =>
    column >= 0 ? String(row[column] ?? "").trim() : "";

  return (rows ?? [])
    .slice(start + 1)
    .map((row, offset) => {
      const rowNumber = start + offset + 2;
      const base = {
        rowNumber,
        valid: false,
        reason: "",
        date: null,
        name: "",
        pos: "",
        amount: 0,
        type: "expense",
        category: defaultCategory,
        note: "",
      };

      if (isBlankRow(row)) return { ...base, reason: "Baris kosong" };

      const rawDate = row[columns.date];
      const date =
        typeof rawDate === "number"
          ? excelSerialToDate(rawDate)
          : parseDate(rawDate);
      if (!date) return { ...base, reason: "Tanggal tidak dikenali" };

      const name = cell(row, columns.name).slice(0, 60);
      if (!name) return { ...base, date, reason: "Judul kosong" };

      const pos = cell(row, columns.pos).slice(0, 60);
      const note = cell(row, columns.note).slice(0, 200);
      const income = columns.income >= 0 ? parseAmount(row[columns.income]) : null;
      const expense =
        columns.expense >= 0 ? parseAmount(row[columns.expense]) : null;
      const incomeValue = income !== null && income > 0 ? income : 0;
      const expenseValue = expense !== null && expense > 0 ? expense : 0;

      const candidate = { ...base, date, name, pos, note };

      if (incomeValue <= 0 && expenseValue <= 0) {
        return { ...candidate, reason: "Pemasukan dan pengeluaran kosong" };
      }
      if (incomeValue > 0 && expenseValue > 0) {
        return {
          ...candidate,
          reason: "Baris berisi pemasukan dan pengeluaran sekaligus",
        };
      }

      return {
        ...candidate,
        valid: true,
        amount: incomeValue > 0 ? incomeValue : expenseValue,
        type: incomeValue > 0 ? "income" : "expense",
        category:
          categoryMode === "auto"
            ? guessPosCategory(name, pos)
            : defaultCategory,
      };
    });
}
