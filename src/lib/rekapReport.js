import { endOfDay, startOfDay } from "./analytics.js";

/**
 * Rekap kas 6 kolom untuk satu rentang tanggal. Fungsi murni: tidak mengubah
 * transaksi masukan dan tidak melakukan request jaringan.
 */
export function buildRekapReport({ transactions, start, end }) {
  const from = startOfDay(start);
  const to = endOfDay(end);

  const rows = transactions
    .filter(
      (transaction) =>
        transaction.date >= from && transaction.date <= to,
    )
    .sort((a, b) => a.date - b.date)
    .map((transaction) => {
      const isIncome = transaction.type === "income";
      return {
        id: transaction.id,
        date: transaction.date,
        name: transaction.name,
        pos: transaction.pos ?? "",
        income: isIncome ? transaction.amount : 0,
        expense: isIncome ? 0 : transaction.amount,
        note: transaction.note ?? "",
        category: transaction.category,
        account: transaction.account,
      };
    });

  let income = 0;
  let expense = 0;
  rows.forEach((row) => {
    income += row.income;
    expense += row.expense;
  });

  return {
    income,
    expense,
    difference: income - expense,
    rows,
  };
}
