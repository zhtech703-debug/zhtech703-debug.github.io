/**
 * Kolom wajib pada form transaksi. Dipakai untuk memberi tahu pengguna
 * kolom mana yang belum terisi, bukan sekadar mematikan tombol simpan.
 */
export const TRANSACTION_FIELD_LABELS = {
  amount: "nominal",
  name: "nama transaksi",
  account: "sumber dana",
};

export function missingTransactionFields({ amount, name, account }) {
  const missing = [];
  if (!(Number(amount) > 0)) missing.push({ key: "amount", label: TRANSACTION_FIELD_LABELS.amount });
  if (!String(name ?? "").trim()) missing.push({ key: "name", label: TRANSACTION_FIELD_LABELS.name });
  if (!String(account ?? "").trim()) missing.push({ key: "account", label: TRANSACTION_FIELD_LABELS.account });
  return missing;
}
