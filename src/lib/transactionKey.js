import { getDateKey } from "../data.js";

/**
 * Kunci anti-duplikat untuk impor: hari, jam, nama, nominal, rekening, tipe,
 * pos, dan catatan.
 */
export function transactionKey(transaction) {
  const date = transaction.date;
  return [
    getDateKey(date),
    date.getHours(),
    date.getMinutes(),
    transaction.name.trim().toLowerCase(),
    Math.round(transaction.amount),
    transaction.account.toLowerCase(),
    transaction.type,
    String(transaction.pos ?? "").trim().toLowerCase(),
    String(transaction.note ?? "").trim().toLowerCase(),
  ].join("|");
}
