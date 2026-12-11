/**
 * Deteksi kata kunci pinjaman pada teks transaksi. Fungsi ini hanya
 * mengusulkan arah; keputusan akhir tetap di tangan pengguna.
 */

const DIRECTION_RULES = [
  {
    direction: "receivable",
    pattern: /\b(piutang|meminjamkan|pinjaman keluar)\b/,
  },
  {
    direction: "payable",
    pattern: /\b(hutang|utang|terima pinjaman|dapat pinjaman|pinjaman masuk)\b/,
  },
];

const AMBIGUOUS_PATTERN = /\b(pinjaman|pinjam|talangan|kredit)\b/;

function normalizeText({ name, note, pos } = {}) {
  return [name, note, pos]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function detectDebtKeyword(input) {
  const text = normalizeText(input);
  if (!text) return { matched: null, suggested: null };

  for (const rule of DIRECTION_RULES) {
    const match = text.match(rule.pattern);
    if (match) return { matched: match[1], suggested: rule.direction };
  }

  const ambiguous = text.match(AMBIGUOUS_PATTERN);
  if (ambiguous) return { matched: ambiguous[1], suggested: null };

  return { matched: null, suggested: null };
}
