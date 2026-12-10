import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  LayoutDashboard,
  PieChart,
  Settings as SettingsIcon,
} from "lucide-react";
import { LiquidGlassSurface } from "./liquid-glass/LiquidGlass";
import { createConvexLoupeDisplacementDataUrl } from "./liquid-glass/displacement-map";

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
  const index = Math.max(
    tabs.findIndex((tab) => tab.id === activeTab),
    0,
  );
  const uid = useId().replace(/:/g, "");
  const loupeFilterId = `zhkas-loupe-${uid}`;
  const barRef = useRef(null);

  const [trackWidth, setTrackWidth] = useState(372);
  const trackHeight = 62;
  const tabCount = tabs.length;
  const tabWidth = trackWidth / tabCount;
  const loupeWidth = Math.max(76, tabWidth + 16);
  const loupeHeight = trackHeight + 8;

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubCenterX, setScrubCenterX] = useState(null);
  const [velocityStretch, setVelocityStretch] = useState(0);

  const dragMeta = useRef({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    moved: false,
  });

  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setTrackWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const loupeMap = useMemo(() => {
    if (wide) return "";
    return createConvexLoupeDisplacementDataUrl({
      width: Math.round(loupeWidth),
      height: Math.round(loupeHeight),
      bezelWidth: 16,
    });
  }, [wide, loupeWidth, loupeHeight]);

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
    : {};

  const minCenterX = tabWidth * 0.5;
  const maxCenterX = trackWidth - tabWidth * 0.5;
  const restCenterX = (index + 0.5) * tabWidth;
  const currentCenterX =
    scrubCenterX !== null
      ? clamp(scrubCenterX, minCenterX - 4, maxCenterX + 4)
      : restCenterX;

  function xFromClient(clientX) {
    const el = barRef.current;
    if (!el) return restCenterX;
    const r = el.getBoundingClientRect();
    return clamp(clientX - r.left, 0, r.width);
  }

  function handlePointerDown(e) {
    if (wide) return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    const localX = xFromClient(e.clientX);
    dragMeta.current = {
      active: true,
      startX: localX,
      lastX: localX,
      lastTime: performance.now(),
      moved: false,
    };
    setIsScrubbing(true);
    setScrubCenterX(localX);
    setVelocityStretch(0);
  }

  function handlePointerMove(e) {
    if (wide || !dragMeta.current.active) return;
    const localX = xFromClient(e.clientX);
    const now = performance.now();
    const dt = Math.max(8, now - dragMeta.current.lastTime);
    const vx = (localX - dragMeta.current.lastX) / dt;

    if (Math.abs(localX - dragMeta.current.startX) > 4) {
      dragMeta.current.moved = true;
    }

    dragMeta.current.lastX = localX;
    dragMeta.current.lastTime = now;
    setScrubCenterX(localX);
    setVelocityStretch(Math.min(0.14, Math.abs(vx) * 0.08));
  }

  function finishScrub(e) {
    if (wide || !dragMeta.current.active) return;
    dragMeta.current.active = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    const finalX = xFromClient(e.clientX);
    const targetIdx = clamp(Math.floor((finalX / trackWidth) * tabCount), 0, tabCount - 1);
    onChange(tabs[targetIdx].id);

    setIsScrubbing(false);
    setScrubCenterX(null);
    setVelocityStretch(0);
  }

  const magnification = isScrubbing ? 1.24 : 1.06;
  const loupeLeft = currentCenterX - loupeWidth / 2;
  const loupeTop = (trackHeight - loupeHeight) / 2;
  const mirrorTranslateX = loupeWidth / 2 - currentCenterX * magnification;
  const mirrorTranslateY = loupeHeight / 2 - (trackHeight / 2) * magnification;
  const loupeScaleX = isScrubbing ? 1.1 + velocityStretch : 1;
  const loupeScaleY = isScrubbing ? 1.16 - velocityStretch * 0.35 : 1;

  const nearestIdx = clamp(Math.round(currentCenterX / tabWidth - 0.5), 0, tabCount - 1);

  return (
    <LiquidGlassSurface
      as="nav"
      aria-label="Navigasi utama"
      variant="clear"
      radius={wide ? 26 : 999}
      blur={14}
      saturation={190}
      refractionScale={16}
      bezelWidth={16}
      interactive={false}
      className={`main-nav relative ${wide ? "h-[330px] w-full p-1.5" : "mx-auto max-w-[412px] p-1"}`}
    >
      {loupeMap && !wide && (
        <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute h-0 w-0">
          <defs>
            <filter
              id={loupeFilterId}
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={loupeMap}
                x="0"
                y="0"
                width={Math.round(loupeWidth)}
                height={Math.round(loupeHeight)}
                result="loupeMap"
                preserveAspectRatio="none"
              />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="rSrc"
              />
              <feDisplacementMap
                in="rSrc"
                in2="loupeMap"
                scale={isScrubbing ? 24 : 10}
                xChannelSelector="R"
                yChannelSelector="G"
                result="rOut"
              />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="gSrc"
              />
              <feDisplacementMap
                in="gSrc"
                in2="loupeMap"
                scale={isScrubbing ? 19 : 8}
                xChannelSelector="R"
                yChannelSelector="G"
                result="gOut"
              />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="bSrc"
              />
              <feDisplacementMap
                in="bSrc"
                in2="loupeMap"
                scale={isScrubbing ? 14 : 6}
                xChannelSelector="R"
                yChannelSelector="G"
                result="bOut"
              />
              <feBlend in="rOut" in2="gOut" mode="screen" result="rgOut" />
              <feBlend in="rgOut" in2="bOut" mode="screen" />
            </filter>
          </defs>
        </svg>
      )}

      <div
        ref={barRef}
        className={`relative ${wide ? "h-full" : "cursor-grab active:cursor-grabbing select-none"}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishScrub}
        onPointerCancel={finishScrub}
        style={{
          height: wide ? "100%" : `${trackHeight}px`,
          touchAction: wide ? "auto" : "none",
        }}
      >
        {/* Wide desktop vertical sliding pill */}
        {wide && (
          <div
            aria-hidden="true"
            className="nav-indicator absolute left-1.5 right-1.5 rounded-[19px] border"
            style={{
              ...indicatorStyle,
              transition:
                "transform 420ms cubic-bezier(0.32, 0.72, 0, 1), width 300ms ease, height 300ms ease",
            }}
          >
            <span className="absolute inset-x-3 top-0 h-px bg-white/45" />
            <span className="absolute left-1/2 top-1/2 h-5 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]/18 blur-md" />
          </div>
        )}

        {/* Base Tab Buttons */}
        <div
          className={`relative z-10 grid ${
            wide ? "h-full grid-cols-1 grid-rows-5" : "h-full grid-cols-5"
          }`}
          style={{ opacity: !wide && isScrubbing ? 0.72 : 1 }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (wide) onChange(tab.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onChange(tab.id);
                  }
                }}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-w-0 items-center rounded-[19px] transition-colors duration-200 ${
                  wide
                    ? "min-h-[44px] justify-start gap-3 px-3.5 text-[12.5px]"
                    : "flex-col justify-center gap-1 px-0.5 py-2 text-[10.5px] leading-none"
                } ${active ? "nav-tab-active font-semibold text-white" : "font-medium text-slate-400 hover:text-slate-200"}`}
              >
                <Icon
                  size={wide ? 18 : 18}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={active ? "nav-icon-active" : ""}
                />
                <span className="block max-w-full truncate tracking-[0.01em]">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile iOS 27 Sliding Magnifying Loupe Capsule */}
        {!wide && (
          <div
            aria-hidden="true"
            className="nav-loupe pointer-events-none absolute z-20 overflow-hidden rounded-full"
            style={{
              width: `${loupeWidth}px`,
              height: `${loupeHeight}px`,
              left: 0,
              top: `${loupeTop}px`,
              transform: `translate3d(${loupeLeft}px, 0, 0) scale(${loupeScaleX}, ${loupeScaleY})`,
              transition: isScrubbing
                ? "transform 85ms cubic-bezier(0.2, 0.8, 0.2, 1)"
                : "transform 360ms cubic-bezier(0.32, 0.72, 0, 1)",
              background: isScrubbing
                ? "radial-gradient(120% 100% at 50% 18%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 58%, rgba(255,255,255,0.14) 100%)"
                : "var(--lg-loupe-rest-bg, rgba(255, 255, 255, 0.12))",
              WebkitBackdropFilter: isScrubbing ? "blur(2px) saturate(210%)" : "blur(8px) saturate(185%)",
              backdropFilter: isScrubbing ? "blur(2px) saturate(210%)" : "blur(8px) saturate(185%)",
              boxShadow: isScrubbing
                ? "0 14px 30px -6px rgba(0,0,0,0.55), inset 0 1.5px 1px rgba(255,255,255,0.88), inset 0 -1.5px 1px rgba(255,255,255,0.34)"
                : "0 6px 18px -6px rgba(0,0,0,0.38), inset 0 1px 0.5px rgba(255,255,255,0.58), inset 0 -1px 0.5px rgba(255,255,255,0.16)",
            }}
          >
            {/* Synchronized Magnified + Chromatic Prism Inner Tab Row */}
            <div
              className="absolute inset-0"
              style={{
                filter: loupeMap ? `url(#${loupeFilterId}) brightness(1.1)` : "brightness(1.08)",
              }}
            >
              <div
                className="absolute left-0 top-0"
                style={{
                  width: `${trackWidth}px`,
                  height: `${trackHeight}px`,
                  transformOrigin: "0 0",
                  transform: `translate3d(${mirrorTranslateX}px, ${mirrorTranslateY}px, 0) scale(${magnification})`,
                }}
              >
                <div className="grid h-full w-full grid-cols-5">
                  {tabs.map((tab, i) => {
                    const Icon = tab.icon;
                    const focused = i === nearestIdx;
                    return (
                      <div
                        key={`loupe-${tab.id}`}
                        className="nav-loupe-item flex flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10.5px] font-semibold leading-none text-white"
                      >
                        <Icon
                          size={18}
                          strokeWidth={focused ? 2.25 : 1.9}
                          className="nav-icon-active"
                        />
                        <span className="block max-w-full truncate tracking-[0.01em]">
                          {tab.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Crisp Fresnel Specular Rim Catchlight */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                padding: "1.5px",
                background: isScrubbing
                  ? "linear-gradient(160deg, rgba(255,255,255,0.92) 0%, rgba(165,225,255,0.48) 38%, rgba(255,255,255,0.14) 68%, rgba(255,255,255,0.68) 100%)"
                  : "linear-gradient(170deg, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0.34) 100%)",
                WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                WebkitMaskComposite: "xor",
                mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                maskComposite: "exclude",
              }}
            />
          </div>
        )}
      </div>
    </LiquidGlassSurface>
  );
}
