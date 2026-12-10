import { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  LayoutDashboard,
  PieChart,
  Settings as SettingsIcon,
} from "lucide-react";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlass";
import { createMeniscusDisplacementDataUrl } from "./liquid-glass/displacement-map";

const tabs = [
  { id: "overview", label: "Beranda", icon: LayoutDashboard },
  { id: "transactions", label: "Transaksi", icon: ArrowLeftRight },
  { id: "recap", label: "Rekap", icon: PieChart },
  { id: "debts", label: "Hutang", icon: BookOpen },
  { id: "settings", label: "Atur", icon: SettingsIcon },
];

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export default function BottomNav({ activeTab, onChange, wide = false }) {
  const index = Math.max(tabs.findIndex((tab) => tab.id === activeTab), 0);
  const barRef = useRef(null);
  const [lens, setLens] = useState({ active: false, x: 0, y: 0, px: 0.5 });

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

  function updateLens(clientX, clientY) {
    const el = barRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = clamp(clientX - r.left, 0, r.width);
    const y = clamp(clientY - r.top, 0, r.height);
    setLens({ active: true, x, y, px: x / r.width });
  }

  function onPointerDown(e) {
    updateLens(e.clientX, e.clientY);
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
  }
  function onPointerMove(e) {
    if (!lens.active && e.buttons === 0) return;
    if (e.buttons === 0 && !lens.active) return;
    if (e.pressure === 0 && e.pointerType === "mouse" && e.buttons !== 1) {
      // hover on desktop: still show lens
    }
    updateLens(e.clientX, e.clientY);
  }
  function onPointerLeave() {
    setLens((s) => ({ ...s, active: false }));
  }
  function onPointerUp(e) {
    // select nearest tab on tap/release
    const el = barRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const relX = clamp(e.clientX - r.left, 0, r.width);
      const relY = clamp(e.clientY - r.top, 0, r.height);
      let idx;
      if (wide) {
        idx = Math.floor((relY / r.height) * tabs.length);
      } else {
        idx = Math.floor((relX / r.width) * tabs.length);
      }
      idx = clamp(idx, 0, tabs.length - 1);
      onChange(tabs[idx].id);
    }
    setLens((s) => ({ ...s, active: false }));
  }

  // proximity-based magnification (dock-like) when lens active
  function magFor(i) {
    if (!lens.active || wide) return { scale: 1, lift: 0, glow: 0 };
    const center = (i + 0.5) / tabs.length;
    const d = Math.abs(lens.px - center);
    const influence = Math.max(0, 1 - d / 0.34);
    const eased = influence * influence;
    return { scale: 1 + eased * 0.58, lift: eased * -14, glow: eased };
  }

  const lensW = wide ? 76 : 96;
  const lensH = wide ? 76 : 72;
  const lensMap = useMemo(() => {
    if (!lens.active || wide) return "";
    return createMeniscusDisplacementDataUrl({ width: lensW, height: lensH, radius: lensH / 2, bezelWidth: 14 });
  }, [lens.active, wide, lensW, lensH]);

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
      className={`main-nav glass-dock relative p-1.5 ${wide ? "h-[330px] w-full" : ""}`}
    >
      <div
        ref={barRef}
        className="relative"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerLeave}
        style={{ touchAction: "none" }}
      >
        <div
          aria-hidden="true"
          className={`nav-indicator absolute rounded-[19px] border ${wide ? "left-1.5 right-1.5" : "inset-y-1.5 left-1.5 w-[calc((100%-12px)/5)]"}`}
          style={{
            ...indicatorStyle,
            transition: lens.active
              ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms ease, height 300ms ease"
              : "transform 560ms cubic-bezier(0.34, 1.56, 0.64, 1), width 300ms ease, height 300ms ease",
          }}
        >
          <span className="absolute inset-x-3 top-0 h-px bg-white/45" />
          <span className="absolute left-1/2 top-1/2 h-5 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]/18 blur-md" />
        </div>

        {/* Magnifier lens (press & drag) */}
        {lens.active && !wide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20"
            style={{
              left: lens.x - lensW / 2,
              top: lens.y - lensH / 2 - 4,
              width: lensW,
              height: lensH,
              transition: "left 35ms linear, top 35ms linear",
            }}
          >
            {lensMap && (
              <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }}>
                <defs>
                  <filter id="zhkas-lens-filter" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
                    <feImage href={lensMap} x="0" y="0" width={lensW} height={lensH} result="map" preserveAspectRatio="none" />
                    <feDisplacementMap in="SourceGraphic" in2="map" scale="18" xChannelSelector="R" yChannelSelector="G" />
                  </filter>
                </defs>
              </svg>
            )}
            {/* lens body */}
            <div
              className="lens-pop absolute inset-0 rounded-[999px]"
              style={{
                background: "radial-gradient(ellipse 70% 55% at 35% 28%, rgba(255,255,255,0.48), rgba(255,255,255,0.10) 38%, rgba(140,210,255,0.08) 62%, rgba(255,255,255,0.18) 100%)",
                boxShadow: "0 14px 34px rgba(0,0,0,0.34), 0 2px 6px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -8px 18px rgba(255,255,255,0.10)",
                backdropFilter: (lensMap && typeof CSS !== 'undefined' && CSS.supports?.('backdrop-filter', 'url(#x) blur(1px)'))
                  ? "url(#zhkas-lens-filter) blur(0.6px) saturate(190%) brightness(1.08)"
                  : "blur(0.8px) saturate(190%) brightness(1.08)",
                WebkitBackdropFilter: "blur(0.8px) saturate(190%) brightness(1.08)",
                border: "1px solid rgba(255,255,255,0.32)",
              }}
            />
            {/* prismatic RGB edge refraction */}
            <div
              className="absolute -inset-[2px] rounded-[999px]"
              style={{
                background: "conic-gradient(from 210deg, rgba(255,90,120,0.7), rgba(255,220,90,0.55), rgba(120,255,190,0.55), rgba(110,200,255,0.75), rgba(190,130,255,0.65), rgba(255,90,120,0.7))",
                WebkitMask: "radial-gradient(ellipse 85% 80% at 50% 50%, transparent 58%, #000 64%, #000 74%, transparent 82%)",
                mask: "radial-gradient(ellipse 85% 80% at 50% 50%, transparent 58%, #000 64%, #000 74%, transparent 82%)",
                filter: "blur(1.4px) saturate(180%)",
                opacity: 1,
                mixBlendMode: "screen",
              }}
            />
            {/* secondary RGB split for chromatic aberration feel */}
            <div
              className="absolute -inset-[1px] rounded-[999px]"
              style={{
                background: "conic-gradient(from 30deg, rgba(255,60,90,0.28), rgba(80,255,180,0.28), rgba(100,160,255,0.35), rgba(255,60,90,0.28))",
                WebkitMask: "radial-gradient(ellipse 85% 80% at 50% 50%, transparent 66%, #000 72%, #000 76%, transparent 84%)",
                mask: "radial-gradient(ellipse 85% 80% at 50% 50%, transparent 66%, #000 72%, #000 76%, transparent 84%)",
                filter: "blur(0.8px)",
                mixBlendMode: "screen",
              }}
            />
            {/* top specular */}
            <div
              className="absolute inset-[10%] rounded-[999px]"
              style={{
                background: "radial-gradient(ellipse 65% 45% at 32% 26%, rgba(255,255,255,0.78), rgba(255,255,255,0.18) 40%, transparent 68%)",
                mixBlendMode: "screen",
              }}
            />
          </div>
        )}

        <div className={`relative grid ${wide ? "h-full grid-cols-1 grid-rows-5" : "grid-cols-5"}`}>
          {tabs.map((tab, i) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const m = magFor(i);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => { /* selection handled on pointerUp for drag; click works for keyboard */ if (!lens.active) onChange(tab.id); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(tab.id); } }}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-w-0 items-center rounded-[19px] transition-colors duration-300 ${
                  wide
                    ? "min-h-[44px] justify-start gap-3 px-3.5 text-[11px]"
                    : "flex-col justify-center gap-1 px-0.5 py-2.5 text-[9px] leading-none"
                } ${active ? "text-white" : "text-slate-500 hover:text-slate-300"}`}
              >
                <span
                  className="relative grid place-items-center transition-transform duration-150"
                  style={{
                    transform: `translateY(${active && !lens.active ? -2 : m.lift}px) scale(${active && !lens.active ? 1.1 : m.scale})`,
                    transitionTimingFunction: lens.active ? "cubic-bezier(0.22,1,0.36,1)" : "cubic-bezier(0.34,1.56,0.64,1)",
                    transitionDuration: lens.active ? "90ms" : "420ms",
                    filter: m.glow > 0.2 ? `drop-shadow(0 0 ${10 * m.glow}px color-mix(in srgb, var(--accent) 70%, white))` : "none",
                    zIndex: m.glow > 0.1 ? 30 : 1,
                  }}
                >
                  <Icon
                    size={wide ? 17 : 16}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={active ? "nav-icon-active" : ""}
                  />
                </span>
                <span
                  className={`block max-w-full truncate tracking-[0.015em] transition-all duration-150 ${active ? "font-semibold text-slate-100" : "font-medium"}`}
                  style={{
                    transform: `translateY(${m.lift * 0.35}px) scale(${1 + (m.scale - 1) * 0.55})`,
                    transitionTimingFunction: lens.active ? "cubic-bezier(0.22,1,0.36,1)" : "cubic-bezier(0.34,1.56,0.64,1)",
                    transitionDuration: lens.active ? "90ms" : "420ms",
                    zIndex: m.glow > 0.1 ? 30 : 1,
                  }}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </LiquidGlassSurface>
  );
}
