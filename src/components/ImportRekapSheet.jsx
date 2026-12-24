import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { categoryMeta } from "../data";
import { expenseCategories } from "../lib/csv";
import { formatRupiah } from "../lib/format";
import {
  buildRekapRows,
  findRekapHeader,
  readRekapTable,
} from "../lib/rekap";
import { useFinance } from "../lib/store";
import { transactionKey } from "../lib/transactionKey";
import {
  AccountPicker,
  CancelButton,
  ErrorNote,
  InfoNote,
  PillGroup,
  SheetShell,
  SubmitButton,
} from "./SheetKit";

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const KAS_ACCOUNT = "Kas Operasional";
const KAS_PATTERN = /^kas operasional(?:\s|$)/i;
const PREVIEW_LIMIT = 6;
const DEFAULT_INCOME_NOTE = "Pemasukan dicatat manual";
const DEFAULT_EXPENSE_NOTE = "Pengeluaran dicatat manual";
const HEADER_ERROR =
  "Header TANGGAL/JUDUL/KATEGORI/PEMASUKAN/PENGELUARAN/KETERANGAN tidak ditemukan.";

const categoryModeOptions = [
  { id: "auto", label: "Tebak otomatis" },
  { id: "manual", label: "Pilih kategori" },
];

function formatShortDate(date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(date);
}

/**
 * Satu sumber payload untuk pratinjau dan impor (R19): kunci duplikat yang
 * ditampilkan harus memakai catatan default yang sama dengan yang disimpan.
 * Kategori pemasukan dikunci ke "pemasukan" karena store menurunkan `type`
 * dari kategori, bukan dari field `type`.
 */
function buildImportPayload(row, account) {
  const isIncome = row.type === "income";
  return {
    name: row.name,
    amount: row.amount,
    type: row.type,
    category: isIncome ? "pemasukan" : row.category,
    account,
    note: row.note || (isIncome ? DEFAULT_INCOME_NOTE : DEFAULT_EXPENSE_NOTE),
    date: row.date,
    pos: row.pos,
  };
}

export default function ImportRekapSheet({ open, onClose }) {
  const { accounts, addAccount, importTransactions, transactions } = useFinance();
  const fileInputRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState(null);
  const [account, setAccount] = useState("");
  const [categoryMode, setCategoryMode] = useState("auto");
  const [defaultCategory, setDefaultCategory] = useState("belanja");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    const kas = accounts.find((item) => KAS_PATTERN.test(item.bank));
    setFileName("");
    setParsed(null);
    setAccount(kas?.bank ?? accounts[0]?.bank ?? "");
    setCategoryMode("auto");
    setDefaultCategory("belanja");
    setError("");
    setReading(false);
    setDragging(false);
    setResult(null);
    // Sengaja hanya bergantung pada `open`: perubahan daftar rekening setelah
    // impor tidak boleh mereset tampilan hasil.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const kasAccount = useMemo(
    () => accounts.find((item) => KAS_PATTERN.test(item.bank)) ?? null,
    [accounts],
  );

  const built = useMemo(() => {
    if (!parsed) return [];
    return buildRekapRows({
      rows: parsed.rows,
      headerIndex: parsed.headerIndex,
      columns: parsed.columns,
      categoryMode,
      defaultCategory,
    });
  }, [parsed, categoryMode, defaultCategory]);

  const candidates = useMemo(() => {
    if (built.length === 0) return [];
    const seen = new Set(transactions.map(transactionKey));
    return built.map((row) => {
      if (!row.valid) return { ...row, duplicate: false };
      const key = transactionKey(buildImportPayload(row, account));
      const duplicate = seen.has(key);
      if (!duplicate) seen.add(key);
      return { ...row, duplicate };
    });
  }, [built, transactions, account]);

  const readyCount = candidates.filter(
    (row) => row.valid && !row.duplicate,
  ).length;
  const duplicateCount = candidates.filter((row) => row.duplicate).length;
  const invalidCount = candidates.filter((row) => !row.valid).length;

  async function handleFile(file) {
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setError("Ukuran file maksimal 4 MB.");
      return;
    }
    if (!/\.(xlsx|csv|txt)$/i.test(file.name)) {
      setError("Pilih file .xlsx, .csv, atau .txt.");
      return;
    }

    setReading(true);
    setError("");
    setResult(null);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { rows, rowCount } = readRekapTable({ fileName: file.name, bytes });
      const header = findRekapHeader(rows);

      if (!header) {
        setFileName("");
        setParsed(null);
        const firstRow = rows[0];
        setError(
          `Header TANGGAL/JUDUL/KATEGORI/PEMASUKAN/PENGELUARAN/KETERANGAN tidak ditemukan. File berisi ${rowCount} baris. Baris pertama: ${firstRow?.length ? firstRow.map((c) => String(c)).join(" | ") : "(kosong)"}.`,
        );
        return;
      }

      setFileName(file.name);
      setParsed({
        rows,
        columns: header.columns,
        headerIndex: header.index,
      });
    } catch {
      setFileName("");
      setParsed(null);
      setError(
        "File rekap tidak bisa dibaca. Pastikan file .xlsx atau .csv yang valid.",
      );
    } finally {
      setReading(false);
    }
  }

  function backToUpload() {
    setFileName("");
    setParsed(null);
    setError("");
    setResult(null);
  }

  function handleCreateKas() {
    const created = addAccount({ bank: KAS_ACCOUNT, balance: 0 });
    if (!created) {
      setError(
        "Rekening Kas Operasional tidak bisa dibuat. Tambahkan lewat menu Kartu.",
      );
      return;
    }
    setAccount(created);
    setError("");
  }

  function handleImport() {
    const summary = importTransactions(
      candidates
        .filter((row) => row.valid && !row.duplicate)
        .map((row) => buildImportPayload(row, account)),
    );

    // Preview sudah menandai duplikat (termasuk intra-file) dan baris tidak valid.
    // Baris itu tidak dikirim ke store; gabungkan agar ringkasan tetap jujur.
    setResult({
      imported: summary.imported,
      duplicates: duplicateCount + summary.duplicates,
      invalid: invalidCount + summary.invalid,
    });
  }

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      label="Impor rekap kas"
      title="Impor rekap"
      subtitle="Baca tabel rekap kas 6 kolom dari file Excel atau CSV di perangkat ini. File tidak diunggah ke server."
      badge={
        <span className="inline-flex items-center gap-1 rounded-full border border-mint/[0.14] bg-mint/[0.07] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-mint">
          <ShieldCheck size={11} strokeWidth={2.1} />
          Diproses lokal
        </span>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.csv,.txt"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      <ErrorNote>{error}</ErrorNote>

      {result ? (
        <ResultView result={result} onClose={onClose} />
      ) : parsed ? (
        <PreviewView
          fileName={fileName}
          candidates={candidates}
          readyCount={readyCount}
          duplicateCount={duplicateCount}
          invalidCount={invalidCount}
          accounts={accounts}
          account={account}
          kasAccount={kasAccount}
          categoryMode={categoryMode}
          defaultCategory={defaultCategory}
          onAccountChange={setAccount}
          onCategoryModeChange={setCategoryMode}
          onDefaultCategoryChange={setDefaultCategory}
          onCreateKas={handleCreateKas}
          onBack={backToUpload}
          onImport={handleImport}
        />
      ) : (
        <div className="mt-5">
          <div
            role="button"
            tabIndex={0}
            aria-label="Pilih file rekap kas"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center rounded-[24px] border border-dashed px-5 py-8 text-center transition ${
              dragging
                ? "border-sky-200/40 bg-sky-300/[0.08]"
                : "border-white/[0.12] bg-white/[0.022] hover:border-sky-200/25 hover:bg-white/[0.04]"
            }`}
          >
            <span className="grid h-12 w-12 place-items-center rounded-[16px] border border-sky-100/10 bg-sky-200/[0.08] text-glacier">
              <Upload size={21} strokeWidth={1.8} />
            </span>
            <p className="mt-3 text-[12px] font-semibold text-slate-200">
              {reading ? "Membaca file…" : "Pilih file rekap"}
            </p>
            <p className="mt-1 text-[10.5px] font-medium text-slate-400">
              atau tarik ke sini · .xlsx, .csv, .txt · maksimal 4 MB
            </p>
          </div>

          <div className="mt-4 rounded-[20px] border border-white/[0.06] bg-white/[0.02] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Format yang dibaca
            </p>
            <ul className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed text-slate-400">
              <li>
                • Kolom TANGGAL, JUDUL, KATEGORI, PEMASUKAN, PENGELUARAN,
                KETERANGAN.
              </li>
              <li>• Baris header boleh berada di mana saja dalam tabel.</li>
              <li>
                • Baris berisi pemasukan dan pengeluaran sekaligus dilewati
                dengan alasan.
              </li>
            </ul>
          </div>
        </div>
      )}
    </SheetShell>
  );
}

function PreviewView({
  fileName,
  candidates,
  readyCount,
  duplicateCount,
  invalidCount,
  accounts,
  account,
  kasAccount,
  categoryMode,
  defaultCategory,
  onAccountChange,
  onCategoryModeChange,
  onDefaultCategoryChange,
  onCreateKas,
  onBack,
  onImport,
}) {
  const preview = candidates.slice(0, PREVIEW_LIMIT);
  const kasSelected = Boolean(kasAccount) && account === kasAccount.bank;
  const allDuplicates =
    candidates.length > 0 && duplicateCount === candidates.length;

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2.5 rounded-[18px] border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sky-300/[0.08] text-glacier">
          <FileSpreadsheet size={16} strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] font-semibold text-slate-200">
            {fileName}
          </p>
          <p className="mt-0.5 text-[10.5px] font-medium text-slate-400">
            {candidates.length} baris · {readyCount} siap
            {duplicateCount > 0 ? ` · ${duplicateCount} duplikat` : ""}
            {invalidCount > 0 ? ` · ${invalidCount} dilewati` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:text-white"
        >
          Ganti
        </button>
      </div>

      <div className="mt-4">
        {accounts.length > 0 ? (
          <AccountPicker
            accounts={accounts}
            value={account}
            onChange={onAccountChange}
          />
        ) : (
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Rekening kas
          </p>
        )}

        {!kasAccount && (
          <button
            type="button"
            onClick={onCreateKas}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-[15px] border border-sky-200/15 bg-sky-300/[0.07] py-2.5 text-[10.5px] font-semibold text-glacier transition hover:bg-sky-300/[0.12] active:scale-[0.98]"
          >
            <Plus size={13} strokeWidth={2.2} />
            Buat Kas Operasional
          </button>
        )}

        {kasSelected && (
          <InfoNote tone="warning">
            Setelah impor, saldo rekening ini akan berkurang sebesar total
            pengeluaran yang masuk. Jika saldo awal belum sesuai, ubah di menu
            Kartu.
          </InfoNote>
        )}
      </div>

      <div className="mt-4">
        <PillGroup
          label="Kategori"
          options={categoryModeOptions}
          value={categoryMode}
          onChange={onCategoryModeChange}
        />
        {categoryMode === "manual" && (
          <select
            value={defaultCategory}
            onChange={(event) => onDefaultCategoryChange(event.target.value)}
            aria-label="Kategori default"
            className="mt-2 w-full rounded-[11px] border border-white/[0.08] bg-[#0B1322] px-2.5 py-2 text-[11px] font-medium text-slate-200 outline-none transition focus:border-sky-200/30"
          >
            {expenseCategories.map((category) => (
              <option key={category} value={category}>
                {categoryMeta[category]?.label ?? category}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-4 rounded-[20px] border border-white/[0.065] bg-white/[0.022] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Pratinjau
          </p>
          <p className="text-[10px] font-medium text-slate-400">
            {readyCount} siap
            {duplicateCount > 0 ? ` · ${duplicateCount} duplikat` : ""}
            {invalidCount > 0 ? ` · ${invalidCount} dilewati` : ""}
          </p>
        </div>

        {candidates.length === 0 ? (
          <InfoNote tone="warning">
            Tidak ada baris data di bawah header yang bisa dibaca.
          </InfoNote>
        ) : (
          <div className="mt-2 space-y-1">
            {preview.map((row) => (
              <div
                key={row.rowNumber}
                className="flex items-center gap-2 rounded-[11px] bg-white/[0.025] px-2.5 py-2"
              >
                <span className="w-12 shrink-0 text-[10px] font-semibold text-slate-400">
                  {row.date ? formatShortDate(row.date) : "—"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-slate-200">
                    {row.name || "—"}
                  </p>
                  <p className="truncate text-[10px] font-medium text-slate-400">
                    {row.pos || "tanpa pos"} ·{" "}
                    {row.valid
                      ? row.duplicate
                        ? "duplikat"
                        : "siap"
                      : row.reason}
                  </p>
                </div>
                <p
                  className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                    row.valid
                      ? row.type === "income"
                        ? "text-mint"
                        : "text-slate-200"
                      : "text-slate-500"
                  }`}
                >
                  {row.valid
                    ? `${row.type === "income" ? "+" : "−"}${formatRupiah(row.amount)}`
                    : "—"}
                </p>
              </div>
            ))}
          </div>
        )}

        {candidates.length > preview.length && (
          <p className="mt-2 text-center text-[10px] font-medium text-slate-400">
            +{candidates.length - preview.length} baris lainnya
          </p>
        )}
      </div>

      {allDuplicates && (
        <InfoNote>
          Semua baris sudah pernah diimpor. Tidak ada transaksi baru yang akan
          ditambahkan.
        </InfoNote>
      )}

      <div className="mt-4 flex items-center gap-2.5">
        <CancelButton onClick={onBack}>Ganti file</CancelButton>
        <SubmitButton
          type="button"
          disabled={readyCount === 0 || !account}
          onClick={onImport}
        >
          Impor {readyCount} transaksi
        </SubmitButton>
      </div>

      <p className="mt-2.5 text-center text-[10px] font-medium text-slate-400">
        Baris duplikat (tanggal, nama, nominal, rekening, pos, keterangan sama)
        dilewati.
      </p>
    </div>
  );
}

function ResultView({ result, onClose }) {
  return (
    <div className="mt-6">
      <div className="flex flex-col items-center rounded-[24px] border border-mint/[0.12] bg-mint/[0.05] px-5 py-7 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-mint text-[#04140F] shadow-[0_18px_40px_-18px_rgba(103,228,184,.8)]">
          <CheckCircle2 size={26} strokeWidth={2.1} />
        </span>
        <p className="mt-4 text-[24px] font-semibold tracking-[-0.04em] text-white">
          {result.imported} transaksi
        </p>
        <p className="mt-1 text-[11px] font-medium text-mint">
          berhasil diimpor ke perangkat ini
        </p>

        <div className="mt-4 flex items-center gap-4 text-[10.5px] font-medium text-slate-400">
          <span>{result.duplicates} duplikat dilewati</span>
          <span className="h-1 w-1 rounded-full bg-slate-500" />
          <span>{result.invalid} baris tidak valid</span>
        </div>
      </div>

      <p className="mt-3 text-center text-[10.5px] leading-relaxed text-slate-400">
        Saldo rekening sudah disesuaikan. Semua data tetap tersimpan lokal dan
        tidak dikirim ke mana pun.
      </p>

      <div className="mt-5 flex">
        <SubmitButton type="button" onClick={onClose}>
          Selesai
        </SubmitButton>
      </div>
    </div>
  );
}
