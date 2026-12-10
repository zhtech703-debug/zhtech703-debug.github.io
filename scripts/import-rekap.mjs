import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildBackup } from "../src/lib/backup.js";
import { readRekapTable, findRekapHeader, buildRekapRows } from "../src/lib/rekap.js";

function usage() {
  console.error(
    "Usage: node scripts/import-rekap.mjs <path-file.xlsx|csv> --out <path-backup.json>",
  );
  process.exit(2);
}

const args = process.argv.slice(2);
const input = args[0];
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? args[outIdx + 1] : null;
if (!input || !out) usage();

const fileName = path.basename(input);
const bytes = new Uint8Array(readFileSync(input));
const { rows } = readRekapTable({ fileName, bytes });
const header = findRekapHeader(rows);
if (!header) {
  console.error("Header rekap tidak ditemukan.");
  process.exit(1);
}

const candidates = buildRekapRows({ rows, ...header });
const valid = candidates.filter((row) => row.valid);
if (valid.length === 0) {
  console.error("Tidak ada baris valid.");
  process.exit(1);
}

const account = {
  id: "ACC-KAS-OPERASIONAL",
  bank: "Kas Operasional",
  balance: 0,
  theme: "slate",
  kind: "Kas Operasional",
  cardType: "Debit",
  cardNumber: "•••• 0000",
  holder: "PEMILIK",
  expiry: "--/--",
  network: "GPN",
};

const transactions = valid.map((row, index) => ({
  id: `ZHK-REKAP-${String(index + 1).padStart(4, "0")}`,
  name: row.name,
  category: row.category,
  amount: row.amount,
  type: row.type,
  date: row.date.toISOString(),
  account: account.bank,
  accountId: account.id,
  note:
    row.note ||
    (row.type === "income"
      ? "Pemasukan dicatat manual"
      : "Pengeluaran dicatat manual"),
  pos: row.pos,
  status: "Berhasil",
  source: "import",
}));

const payload = buildBackup({
  accounts: [account],
  budgets: {},
  transactions: transactions.map((t) => ({ ...t, date: new Date(t.date) })),
  debts: [],
  settings: {
    appLock: false,
    hideBalance: false,
    rememberFilters: true,
    compactMode: false,
    weekStart: "senin",
    currency: "IDR",
    historyDays: 30,
    accent: "glacier",
    cloud: { endpoint: "", token: "", lastSyncedAt: "", lastRemoteExportedAt: "" },
  },
});

writeFileSync(out, JSON.stringify(payload, null, 2), "utf-8");

const income = valid.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);
const expense = valid.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);
console.log(JSON.stringify({ count: valid.length, income, expense, out: path.resolve(out) }));
