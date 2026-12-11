import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  PieChart,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { useFinance } from "../lib/store";
import { buildInsights } from "../lib/insights";
import {
  formatHeaderDate,
  formatMonthYear,
  formatRupiah,
  formatRupiahCompact,
} from "../lib/format";
import BankCardCarousel from "./BankCardCarousel";
import Logo from "./Logo";
import TransactionRow from "./TransactionRow";

export default function Overview({
  showBalance,
  onToggleBalance,
  onNavigate,
  onAddTransaction,
  onImportCsv,
  onOpenData,
  onOpenAccountSettings,
  onNotify,
  onSelectTransaction,
  onShowAllTransactions,
}) {
  const {
    accounts,
    budgetCategories,
    budgetPercent,
    dailySpending,
    debts,
    historyDays,
    monthlyExpense,
    monthlyIncome,
    settings,
    totalBalance,
    totalBudget,
    totalRemaining,
    transactions,
  } = useFinance();
  const [showAllInsights, setShowAllInsights] = useState(false);
  const maxDaily = Math.max(...dailySpending.map((day) => day.total), 1);
  const weekTotal = dailySpending.reduce((total, day) => total + day.total, 0);
  const currentMonth = formatMonthYear().split(" ")[0];

  const setupSteps = [
    {
      id: "account",
      label: "Tambah rekening / dompet",
      detail: "Tempat saldo dan transaksi dicatat.",
      done: accounts.length > 0,
      action: () => {
        if (onOpenAccountSettings) onOpenAccountSettings();
        else onNavigate("settings");
      },
      actionLabel: "Buka",
    },
    {
      id: "first-tx",
      label: "Catat transaksi pertama",
      detail: "Mulai dari pengeluaran atau pemasukan hari ini.",
      done: transactions.length > 0,
      action: () => onAddTransaction("expense"),
      actionLabel: "Catat",
    },
    {
      id: "budget",
      label: "Atur budget bulanan",
      detail: "Opsional, tapi bantu kontrol pengeluaran.",
      done: totalBudget > 0,
      action: () => onNavigate("budgets"),
      actionLabel: "Atur",
      optional: true,
    },
  ];
  const setupDone = setupSteps.filter((s) => s.done).length;
  const showSetup = setupDone < setupSteps.length;

  const quickActions = [
    {
      label: "Catat cepat",
      icon: Plus,
      color: "#A9DEFF",
      background: "rgba(112, 190, 255, 0.12)",
      onClick: () => onAddTransaction("expense"),
    },
    {
      label: "Pemasukan",
      icon: ArrowDownLeft,
      color: "#8FEBC9",
      background: "rgba(103, 228, 184, 0.1)",
      onClick: () => onAddTransaction("income"),
    },
    {
      label: "Hutang",
      icon: ArrowUpRight,
      color: "#FFCE8F",
      background: "rgba(255, 206, 143, 0.1)",
      onClick: () => onNavigate("debts"),
    },
    {
      label: "Budget",
      icon: PieChart,
      color: "#8BE8F3",
      background: "rgba(87, 220, 236, 0.1)",
      onClick: () => onNavigate("budgets"),
    },
  ];

  const insights = buildInsights({
    transactions,
    budgets: {},
    budgetCategories,
    totalBudget,
    totalSpent: totalBudget - totalRemaining,
    monthlyIncome,
    monthlyExpense,
    totalBalance,
    debts,
    settings,
  }).filter((insight) => !(showSetup && insight.id === "start-here"));
  const visibleInsights = showAllInsights ? insights.slice(0, 3) : insights.slice(0, 1);

  return (
    <div className="wide-grid min-h-full">
      <header className="px-5 pt-1">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifikasi"
              onClick={() => onNotify("Belum ada notifikasi baru.")}
              className="relative grid h-10 w-10 place-items-center rounded-[14px] border border-white/[0.075] bg-white/[0.035] text-slate-300 transition hover:bg-white/[0.06] active:scale-95"
            >
              <Bell size={17} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              aria-label={`Buka profil ${settings.name}`}
              onClick={() => onNavigate("settings")}
              className="user-avatar relative grid h-10 w-10 place-items-center overflow-hidden rounded-[14px] border border-white/20 bg-[linear-gradient(145deg,#cceaff,#5f9fd9_58%,#244260)] text-[13px] font-bold text-[#071523] shadow-[inset_0_1px_0_rgba(255,255,255,.5)] transition active:scale-95"
            >
              {(settings.name || "Z").charAt(0).toUpperCase()}
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-tl-[7px] border-l border-t border-[#0A1220] bg-mint" />
            </button>
          </div>
        </div>

        <div className="mt-7">
          <p className="eyebrow">{formatHeaderDate()}</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.045em] text-white">
            Halo, {settings.name}<span className="text-glacier">.</span>
          </h1>
          <p className="mt-2 text-[12px] font-medium text-slate-400">
            {showSetup ? "Mulai dari langkah kecil, semuanya tersimpan di perangkat ini." : "Semua yang penting, dalam satu pandangan."}
          </p>
        </div>
      </header>

      {showSetup && (
        <section data-fold="full" className="mt-5 px-5" aria-label="Langkah mulai">
          <div className="surface relative overflow-hidden rounded-[26px] p-4">
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-glacier/10 blur-3xl" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Mulai cepat</p>
                <p className="mt-1.5 text-[15px] font-semibold tracking-[-0.02em] text-slate-100">Siapkan ZhKas dalam 3 langkah</p>
                <p className="mt-1 text-[11px] font-medium text-slate-400">{setupDone}/3 selesai. Data tetap lokal, tanpa akun.</p>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300 tabular-nums">{setupDone}/3</span>
            </div>
            <div className="relative mt-4 space-y-2">
              {setupSteps.map((step) => {
                const Icon = step.done ? CheckCircle2 : Circle;
                return (
                  <div key={step.id} className={`flex items-center gap-3 rounded-[16px] border px-3 py-2.5 ${step.done ? "border-mint/15 bg-mint/[0.04]" : "border-white/[0.07] bg-white/[0.02]"}`}>
                    <Icon size={17} className={step.done ? "shrink-0 text-mint" : "shrink-0 text-slate-500"} strokeWidth={1.9} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[12px] font-medium ${step.done ? "text-slate-400 line-through decoration-white/10" : "text-slate-200"}`}>
                        {step.label} {step.optional && !step.done ? <span className="text-slate-400">(opsional)</span> : null}
                      </p>
                      {!step.done && <p className="mt-0.5 text-[10.5px] text-slate-400">{step.detail}</p>}
                    </div>
                    {!step.done ? (
                      <button type="button" onClick={step.action} className="shrink-0 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/[0.09] active:scale-95">
                        {step.actionLabel}
                      </button>
                    ) : (
                      <span className="shrink-0 text-[10.5px] font-semibold text-mint/90">Selesai</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section data-fold="full" className={showSetup ? "mt-5" : "mt-7"}>
        <div className="flex items-end justify-between px-5">
          <div>
            <p className="eyebrow">Dompet saya</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <p className="text-[19px] font-semibold leading-none tracking-[-0.035em] text-slate-100 tabular-nums">
                {showBalance ? formatRupiah(totalBalance) : "Rp•••••••"}
              </p>
              <span className="rounded-full border border-white/[0.07] bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                {accounts.length} kartu
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleBalance}
            aria-label={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
            className="grid h-9 w-9 place-items-center rounded-[12px] border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-200 active:scale-95"
          >
            {showBalance ? <Eye size={16} strokeWidth={1.9} /> : <EyeOff size={16} strokeWidth={1.9} />}
          </button>
        </div>

        <BankCardCarousel showBalance={showBalance} onCardPress={onOpenAccountSettings} />
      </section>

      <section data-fold="half" className="mt-7 px-5" aria-label="Aksi cepat">
        <div className="grid grid-cols-4 gap-2.5">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="fade-up group flex flex-col items-center gap-2 rounded-[21px] border border-white/[0.065] bg-[linear-gradient(160deg,rgba(255,255,255,.043),rgba(255,255,255,.014))] px-1 pb-3 pt-3 transition duration-200 hover:border-white/[0.12] hover:bg-white/[0.055] active:scale-[0.97]"
                style={{ animationDelay: `${80 + index * 45}ms` }}
              >
                <span
                  className="grid h-10 w-10 place-items-center rounded-[13px] border border-white/[0.055] transition-transform duration-300 group-hover:-translate-y-0.5"
                  style={{ color: action.color, background: action.background }}
                >
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span className="text-[11px] font-medium tracking-[-0.01em] text-slate-300">{action.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section data-fold="half" className="mt-6 px-5">
        <div className="surface relative overflow-hidden rounded-[28px] p-4">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="eyebrow">Pengeluaran</p>
                <span className="rounded-full border border-white/[0.07] bg-white/[0.035] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{currentMonth}</span>
              </div>
              <p className="mt-2.5 text-[23px] font-semibold leading-none tracking-[-0.045em] text-white tabular-nums">{formatRupiah(monthlyExpense)}</p>
              <div className="mt-2 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-mint/[0.09] px-2 py-0.5 text-[10.5px] font-semibold text-mint">
                  <TrendingDown size={11} strokeWidth={2.2} />
                  7 hari
                </span>
                <span className="text-[10.5px] font-medium text-slate-400">total {formatRupiahCompact(weekTotal)}</span>
              </div>
            </div>

            <div className="w-[108px] shrink-0 pt-0.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">7 hari</p>
                <span className="h-1.5 w-1.5 rounded-full bg-glacier shadow-[0_0_7px_rgba(155,217,255,.7)]" />
              </div>
              <div className="mt-2 flex h-[42px] items-end gap-1">
                {dailySpending.map((day, index) => {
                  const height = Math.max((day.total / maxDaily) * 100, 7);
                  const isToday = index === dailySpending.length - 1;
                  return (
                    <div
                      key={day.date.toISOString()}
                      className={`bar-grow w-full rounded-[4px] ${isToday ? "bg-[linear-gradient(180deg,#D8F4FF_0%,#67BDF6_100%)] shadow-[0_0_16px_rgba(103,189,246,.28)]" : "bg-[linear-gradient(180deg,rgba(154,191,224,.34),rgba(120,154,190,.12))]"}`}
                      style={{ height: `${height}%`, animationDelay: `${120 + index * 45}ms` }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <button type="button" onClick={() => onNavigate("budgets")} className="group relative mt-4 w-full border-t border-white/[0.06] pt-4 text-left">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-[11px] border border-sky-200/10 bg-sky-300/[0.08] text-glacier">
                  <PieChart size={15} strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[12px] font-medium text-slate-200">Budget bulan ini</p>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">{totalBudget > 0 ? `${budgetPercent}% terpakai` : "Belum diatur — ketuk untuk mulai"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <p className="text-[12px] font-semibold text-slate-100 tabular-nums">{formatRupiah(totalRemaining)}</p>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">dari {formatRupiahCompact(totalBudget)}</p>
                </div>
                <ArrowUpRight size={14} className="text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </div>
            </div>
            <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-white/[0.055]">
              <div className="budget-bar h-full rounded-full bg-[linear-gradient(90deg,#4BBDF7,#D2F2FF)] shadow-[0_0_12px_rgba(123,207,255,.3)]" style={{ width: `${Math.min(budgetPercent, 100)}%` }} />
            </div>
          </button>
        </div>
      </section>

      {insights.length > 0 && (
        <section data-fold="half" className="mt-5 px-5">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-semibold tracking-[-0.02em] text-slate-100">Saran untuk kamu</p>
            {insights.length > 1 && (
              <button type="button" onClick={() => setShowAllInsights((v) => !v)} className="text-[11px] font-semibold text-glacier/85 transition hover:text-glacier">
                {showAllInsights ? "Ringkas" : `Lihat semua (${insights.length})`}
              </button>
            )}
          </div>
          <div className="stagger-in mt-3 space-y-2">
            {visibleInsights.map((insight) => (
              <button
                key={insight.id}
                type="button"
                onClick={() => insight.action?.tab && onNavigate(insight.action.tab)}
                className="flex w-full items-start gap-3 rounded-[20px] border border-white/[0.065] bg-[linear-gradient(160deg,rgba(255,255,255,.035),rgba(255,255,255,.013))] p-3.5 text-left transition hover:border-white/[0.12]"
              >
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${insight.tone === "danger" ? "bg-[#FF9C9C]" : insight.tone === "warning" ? "bg-[#FFCE8F]" : insight.tone === "good" ? "bg-mint" : "bg-glacier"}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-slate-200">{insight.title}</p>
                  <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-400">{insight.body}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section data-fold="full" className="mt-7 px-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold tracking-[-0.02em] text-slate-100">Transaksi terbaru</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              {transactions.length === 0 ? "Belum ada transaksi" : `${transactions.length} transaksi dalam ${historyDays} hari`}
            </p>
          </div>
          <button type="button" onClick={onShowAllTransactions} className="group flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] py-1.5 pl-3 pr-2.5 text-[11px] font-semibold text-slate-300 transition hover:bg-white/[0.06] hover:text-white">
            Lihat semua
            <ArrowUpRight size={13} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </button>
        </div>

        <div className="stagger-in mt-3 rounded-[26px] border border-white/[0.065] bg-[linear-gradient(160deg,rgba(255,255,255,.035),rgba(255,255,255,.013))] p-1.5">
          {transactions.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <div className="mx-auto grid h-10 w-10 place-items-center rounded-[14px] border border-white/[0.08] bg-white/[0.03] text-slate-400">
                <Wallet size={18} strokeWidth={1.8} />
              </div>
              <p className="mt-3 text-[13px] font-semibold text-slate-200">Belum ada transaksi</p>
              <p className="mx-auto mt-1 max-w-[240px] text-[11px] leading-relaxed text-slate-400">Catat pengeluaran atau pemasukan pertama supaya ringkasan mulai terisi.</p>
              <button type="button" onClick={() => onAddTransaction("expense")} className="mt-3 rounded-full border border-sky-200/20 bg-sky-300/10 px-4 py-2 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-300/15">
                Catat transaksi pertama
              </button>
            </div>
          ) : (
            transactions.slice(0, 5).map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} onClick={onSelectTransaction} />
            ))
          )}
        </div>
      </section>

      <section data-fold="half" className="mt-5 px-5">
        <button type="button" onClick={onOpenData} className="group relative w-full overflow-hidden rounded-[25px] border border-white/[0.08] bg-[linear-gradient(135deg,rgba(255,255,255,0.05),rgba(255,255,255,0.015))] p-4 text-left transition hover:border-white/[0.14]">
          <div className="relative flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[13px] border border-mint/[0.12] bg-mint/[0.07] text-mint">
              <ShieldCheck size={16} strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-slate-200">Data aman di perangkat ini</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Tanpa koneksi bank/PIN/OTP. Impor, ekspor, dan backup diproses lokal.</p>
            </div>
            <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10.5px] font-semibold text-slate-300">Kelola data</span>
          </div>
        </button>
      </section>
    </div>
  );
}
