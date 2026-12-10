import {
  ArrowLeftRight,
  BookOpen,
  LayoutDashboard,
  PieChart,
  Settings as SettingsIcon,
} from "lucide-react";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlass";

const tabs = [
  { id: "overview", label: "Beranda", icon: LayoutDashboard },
  { id: "transactions", label: "Transaksi", icon: ArrowLeftRight },
  { id: "recap", label: "Rekap", icon: PieChart },
  { id: "debts", label: "Hutang", icon: BookOpen },
  { id: "settings", label: "Atur", icon: SettingsIcon },
];

export default function BottomNav({ activeTab, onChange, wide = false }) {
  const index = Math.max(
    tabs.findIndex((tab) => tab.id === activeTab),
    0,
  );

  const indicatorStyle = wide
    ? {
        top: 6,
        left: 6,
        right: 6,
        bottom: "auto",
        width: "calc(100% - 12px)",
        height: "calc((100% - 12px) / 5)",
        transform: `translate3d(0, ${index * 100}%, 0)`,
      }
    : {
        transform: `translate3d(${index * 100}%, 0, 0)`,
      };

  return (
    <LiquidGlassSurface
      as="nav"
      aria-label="Navigasi utama"
      variant="clear"
      radius={25}
      blur={7}
      saturation={195}
      refractionScale={18}
      bezelWidth={18}
      interactive={false}
      className={`main-nav glass-dock relative p-1.5 ${
        wide ? "h-[330px] w-full" : ""
      }`}
    >
      <div
        aria-hidden="true"
        className={`nav-indicator absolute rounded-[19px] border ${wide ? "left-1.5 right-1.5" : "inset-y-1.5 left-1.5 w-[calc((100%_-_20px)/5)]"}`}
        style={{
          ...indicatorStyle,
          transition: "transform 560ms cubic-bezier(0.34, 1.56, 0.64, 1), width 300ms ease, height 300ms ease",
        }}
      >
        <span className="absolute inset-x-3 top-0 h-px bg-white/45" />
        <span className="absolute left-1/2 top-1/2 h-5 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]/18 blur-md" />
      </div>
      <div
        className={`relative grid ${
          wide ? "h-full grid-cols-1 grid-rows-5" : "grid-cols-5"
        }`}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 items-center rounded-[19px] transition-colors duration-300 ${
                wide
                  ? "min-h-[44px] justify-start gap-3 px-3.5 text-[11px]"
                  : "flex-col justify-center gap-1 px-0.5 py-2 text-[9px] leading-none"
              } ${
                active ? "text-white" : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className={`relative grid place-items-center transition-all duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${active ? (wide ? "scale-105" : "-translate-y-0.5 scale-110") : "scale-100"}`}>
                <Icon
                  size={wide ? 17 : 16}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={active ? "nav-icon-active" : ""}
                />
              </span>
              <span className={`block max-w-full truncate tracking-[0.015em] transition-all duration-300 ${active ? "font-semibold text-slate-100" : "font-medium"}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </LiquidGlassSurface>
  );
}
