import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { useFinance } from "../lib/store";
import { buildRekapReport } from "../lib/rekapReport";
import { createExport, resolveExportRange } from "../lib/reports";
import { formatRupiah } from "../lib/format";
import { localDateStamp, saveBytes } from "../lib/backup";
import { isIOS } from "../lib/platform";
import { SheetShell, PillGroup, ErrorNote, toDateInputValue, parseDateInput } from "./SheetKit";

const PERIODS = [
  { id: "month", label: "Bulan ini" },
  { id: "all", label: "Semua" },
  { id: "custom", label: "Khusus" },
];

function formatDateLabel(date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function RekapKasSheet({ open, onClose, onNotify }) {
  const finance = useFinance();
  const { transactions } = finance;
  const [period, setPeriod] = useState("month");
  const [customStart, setCustomStart] = useState(() => {
    const now = new Date();
    return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [customEnd, setCustomEnd] = useState(() => toDateInputValue(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setPeriod("month");
    setCustomStart(toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)));
    setCustomEnd(toDateInputValue(now));
    setBusy(false);
    setError("");
  }, [open]);

  const customRange = useMemo(() => {
    if (period !== "custom") return null;
    const start = parseDateInput(customStart);
    const end = parseDateInput(customEnd);
    return { start, end };
  }, [period, customStart, customEnd]);

  const rangeError = useMemo(() => {
    if (period !== "custom") return "";
    if (!customRange?.start || !customRange?.end) return "Tanggal mulai dan selesai wajib diisi.";
    if (customRange.start > customRange.end) return "Tanggal mulai tidak boleh lewat dari tanggal selesai.";
    return "";
  }, [period, customRange]);

  const resolved = useMemo(() => {
    if (period === "custom") {
      if (!customRange?.start || !customRange?.end || customRange.start > customRange.end) return null;
      return resolveExportRange(
        {
          start: customRange.start,
          end: customRange.end,
          label: `${formatDateLabel(customRange.start)} - ${formatDateLabel(customRange.end)}`,
        },
        transactions,
      );
    }
    return resolveExportRange(period, transactions);
  }, [period, customRange, transactions]);

  const report = useMemo(() => {
    if (!resolved) return { income: 0, expense: 0, difference: 0, rows: [] };
    return buildRekapReport({ transactions, start: resolved.start, end: resolved.end });
  }, [transactions, resolved]);

  async function handleExport() {
    if (period === "custom" && rangeError) {
      setError(rangeError);
      return;
    }
    if (!resolved) {
      setError("Rentang tanggal belum valid.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await createExport({
        format: "excel",
        variant: "rekap",
        data: finance,
        range: { start: resolved.start, end: resolved.end, label: resolved.label },
      });
      const saved = await saveBytes({
        fileName: result.fileName,
        bytes: result.bytes,
        mime: result.mime,
        title: "Rekap Kas",
        text: "Rekap kas ZhKas",
        preferShare: isIOS(),
      });
      if (saved?.outcome === "cancelled") {
        onNotify?.("Ekspor dibatalkan.");
      } else {
        onNotify?.(`Rekap kas diekspor (${result.summary})`);
      }
    } catch (exportError) {
      const message = exportError?.message || "Ekspor rekap gagal.";
      setError(message);
      onNotify?.(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      label="Rekap kas"
      title="Rekap Kas"
      subtitle="Tabel 6 kolom: tanggal, judul, kategori, pemasukan, pengeluaran, keterangan."
      badge={
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/15 bg-sky-300/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-glacier">
          <FileSpreadsheet size={11} strokeWidth={2.1} />
          {period === "custom" && rangeError ? "Rentang tidak valid" : `${report.rows.length} baris`}
        </span>
      }
    >
      <div className="mt-4">
        <PillGroup
          label="Periode"
          options={PERIODS.map((item) => ({ id: item.id, label: item.label }))}
          value={period}
          onChange={(next) => {
            setPeriod(next);
            setError("");
          }}
        />
      </div>

      {period === "custom" && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Mulai</span>
            <input
              type="date"
              value={customStart}
              onChange={(event) => {
                setCustomStart(event.target.value);
                setError("");
              }}
              className="mt-1.5 w-full rounded-[14px] border border-white/[0.08] bg-[#0B1322] px-3 py-2.5 text-[11px] font-medium text-slate-200 outline-none transition focus:border-sky-200/30"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Sampai</span>
            <input
              type="date"
              value={customEnd}
              onChange={(event) => {
                setCustomEnd(event.target.value);
                setError("");
              }}
              className="mt-1.5 w-full rounded-[14px] border border-white/[0.08] bg-[#0B1322] px-3 py-2.5 text-[11px] font-medium text-slate-200 outline-none transition focus:border-sky-200/30"
            />
          </label>
        </div>
      )}

      {(rangeError || error) && <ErrorNote>{error || rangeError}</ErrorNote>}

      {period === "custom" && rangeError ? (
        <div className="mt-4 rounded-[20px] border border-white/[0.07] bg-white/[0.02] px-4 py-8 text-center">
          <p className="text-[11.5px] font-semibold text-slate-300">Rentang belum valid</p>
          <p className="mt-1 text-[10.5px] font-medium text-slate-400">Perbaiki tanggal mulai/selesai untuk melihat rekap.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <SummaryCard label="Pemasukan" value={formatRupiah(report.income)} tone="mint" />
            <SummaryCard label="Pengeluaran" value={formatRupiah(report.expense)} tone="sky" />
            <SummaryCard
              label="Selisih"
              value={formatRupiah(Math.abs(report.difference))}
              prefix={report.difference < 0 ? "-" : ""}
              tone={report.difference < 0 ? "rose" : "slate"}
            />
          </div>

          <div className="mt-4 overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.02]">
            <div className="overflow-x-auto">
              <table className="min-w-[640px] w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-white/[0.03] text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">Judul</th>
                    <th className="px-3 py-2.5">Kategori</th>
                    <th className="px-3 py-2.5 text-right">Pemasukan</th>
                    <th className="px-3 py-2.5 text-right">Pengeluaran</th>
                    <th className="px-3 py-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-[11px] font-medium text-slate-400">
                        Tidak ada transaksi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row) => (
                      <tr key={row.id} className="border-b border-white/[0.04] last:border-b-0">
                        <td className="whitespace-nowrap px-3 py-2.5 text-[10.5px] font-medium text-slate-400">{localDateStamp(row.date)}</td>
                        <td className="min-w-[140px] px-3 py-2.5 text-[10.5px] font-medium text-slate-200">{row.name}</td>
                        <td className="min-w-[140px] px-3 py-2.5 text-[10.5px] font-medium text-slate-400">{row.pos || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-[10.5px] font-semibold tabular-nums text-mint">
                          {row.income ? formatRupiah(row.income) : ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-[10.5px] font-semibold tabular-nums text-slate-200">
                          {row.expense ? formatRupiah(row.expense) : ""}
                        </td>
                        <td className="min-w-[140px] px-3 py-2.5 text-[10.5px] font-medium text-slate-400">{row.note || ""}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="mt-4 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-[16px] border border-white/[0.08] bg-white/[0.03] py-3.5 text-[11px] font-semibold text-slate-300 transition hover:bg-white/[0.06]"
        >
          Tutup
        </button>
        <button
          type="button"
          onClick={handleExport}
          disabled={busy || Boolean(rangeError)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-[16px] bg-[#CFEDFF] py-3.5 text-[11px] font-bold text-[#07131F] transition hover:bg-[#E2F6FF] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
        >
          <Download size={14} strokeWidth={2.2} />
          {busy ? "Menyiapkan..." : "Ekspor Excel"}
        </button>
      </div>
    </SheetShell>
  );
}

function SummaryCard({ label, value, prefix = "", tone = "slate" }) {
  const tones = {
    mint: "border-mint/[0.1] bg-mint/[0.05] text-mint",
    sky: "border-sky-200/[0.1] bg-sky-300/[0.05] text-glacier",
    rose: "border-rose-300/[0.1] bg-rose-400/[0.05] text-rose-200",
    slate: "border-white/[0.07] bg-white/[0.03] text-slate-200",
  };
  return (
    <div className={`rounded-[16px] border px-3 py-3 ${tones[tone] ?? tones.slate}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1.5 text-[11.5px] font-semibold tracking-[-0.02em] tabular-nums">
        {prefix}{value}
      </p>
    </div>
  );
}
