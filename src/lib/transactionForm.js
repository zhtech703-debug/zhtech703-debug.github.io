/**
 * Kolom wajib pada form transaksi. Dipakai untuk memberi tahu pengguna
 * kolom mana yang belum terisi, bukan sekadar mematikan tombol simpan.
 *
 * Sumber dana sengaja opsional: pengguna yang belum mengatur kartu
 * tetap bisa menyimpan transaksi, lalu mengaturnya nanti dari menu
 * "Kartu sumber dana". Label tampilannya adalah {@link accountLabel}.
 */
export const TRANSACTION_FIELD_LABELS = {
  amount: "nominal",
  name: "nama transaksi",
  account: "sumber dana",
};

export function missingTransactionFields({ amount, name }) {
  const missing = [];
  if (!(Number(amount) > 0)) missing.push({ key: "amount", label: TRANSACTION_FIELD_LABELS.amount });
  if (!String(name ?? "").trim()) missing.push({ key: "name", label: TRANSACTION_FIELD_LABELS.name });
  return missing;
}

/** Label sumber dana untuk transaksi yang belum diatur sumber dananya. */
export function accountLabel(account) {
  const value = String(account ?? "").trim();
  return value || "Diatur nanti";
}
