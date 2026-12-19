import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { SocialLinkItem } from '../data/links';
import { BrandIcon } from './BrandIcon';
import { Magnet } from './Magnet';
import { soundEngine } from '../utils/soundEngine';

interface FloatingSocialOrbitProps {
  items: SocialLinkItem[];
  partyMode?: boolean;
  onHoverStart: (item: SocialLinkItem) => void;
  onHoverEnd: () => void;
}

interface OrbitSatelliteProps {
  item: SocialLinkItem;
  idx: number;
  mouse: { x: number; y: number };
  hoveredId: string | null;
  shockwave: { id: number; power: number };
  partyMode: boolean;
  onEnter: (item: SocialLinkItem) => void;
  onLeave: () => void;
}

const OrbitSatellite: React.FC<OrbitSatelliteProps> = ({
  item,
  idx,
  mouse,
  hoveredId,
  shockwave,
  partyMode,
  onEnter,
  onLeave,
}) => {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [knock, setKnock] = useState({ x: 0, y: 0, rot: 0 });

  useEffect(() => {
    if (shockwave.id === 0) return;
    // Outward radial unit vector from center of 3D head (50, 48)
    const dx = item.anchor[0] - 50;
    const dy = item.anchor[1] - 48;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const push = 46 * shockwave.power;
    setKnock({
      x: ux * push,
      y: uy * push * 0.72,
      rot: (ux >= 0 ? 1 : -1) * 7.5 * shockwave.power,
    });
    const timer = window.setTimeout(() => setKnock({ x: 0, y: 0, rot: 0 }), 175);
    return () => window.clearTimeout(timer);
  }, [shockwave.id, shockwave.power, item.anchor]);

  const isHovered = hoveredId === item.id;
  const isDimmed = hoveredId !== null && !isHovered;

  const px = -mouse.x * item.parallaxDepth;
  const py = -mouse.y * item.parallaxDepth;

  const handleMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 16,
      gx: nx * 100,
      gy: ny * 100,
    });
  };

  return (
    <div
      className={`pointer-events-none absolute ${item.stagePosClass} ${
        isHovered ? 'z-40' : 'z-20'
      }`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 24 }}
        animate={{
          opacity: isDimmed ? 0.38 : 1,
          scale: isDimmed ? 0.95 : 1,
          x: knock.x,
          y: knock.y,
          rotate: knock.rot,
        }}
        transition={
          knock.x !== 0 || knock.y !== 0
            ? { type: 'spring', stiffness: 460, damping: 16 }
            : {
                type: 'spring',
                stiffness: 190,
                damping: 13,
                mass: 0.9,
              }
        }
        className="pointer-events-auto"
      >
        {/* Parallax layer */}
        <div
          style={{
            transform: `translate3d(${px}px, ${py}px, 0)`,
            transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
        >
          {/* Zero-gravity floating bobbing / Party wave dance */}
          <motion.div
            animate={
              isHovered
                ? { y: 0, rotate: 0, scale: 1.07 }
                : partyMode
                  ? {
                      y: [-18, 14, -18],
                      rotate: [
                        item.restRotate - 5,
                        item.restRotate + 5,
                        item.restRotate - 5,
                      ],
                      scale: [1, 1.05, 1],
                    }
                  : {
                      y: [-item.floatY / 2, item.floatY / 2, -item.floatY / 2],
                      rotate: [
                        item.restRotate - 1,
                        item.restRotate + 1,
                        item.restRotate - 1,
                      ],
                      scale: 1,
                    }
            }
            transition={
              isHovered
                ? { type: 'spring', stiffness: 320, damping: 24 }
                : partyMode
                  ? {
                      duration: 0.85,
                      delay: idx * 0.11,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
                  : {
                      duration: item.floatDuration,
                      delay: item.floatDelay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
            }
          >
            <Magnet padding={44} magnetStrength={5.5}>
              <div style={{ perspective: '900px' }}>
                <a
                  ref={cardRef}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-cursor="link"
                  data-cursor-label="OPEN ↗"
                  data-cursor-accent={item.accent}
                  onPointerEnter={() => onEnter(item)}
                  onPointerMove={handleMove}
                  onPointerLeave={() => {
                    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
                    onLeave();
                  }}
                  className="group relative flex flex-col overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#111214]/85 px-3.5 py-3 backdrop-blur-2xl transition-[border-color,box-shadow] duration-300 active:scale-[0.96]"
                  style={{
                    minWidth: '14.5rem',
                    transform: isHovered
                      ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                      : 'rotateX(0deg) rotateY(0deg)',
                    transition: isHovered
                      ? 'transform 0.12s ease-out, box-shadow 0.3s ease, border-color 0.3s ease'
                      : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease, border-color 0.3s ease',
                    borderColor: isHovered
                      ? `rgba(${item.accentRgb}, 0.65)`
                      : partyMode
                        ? 'rgba(163, 255, 18, 0.5)'
                        : undefined,
                    boxShadow: isHovered
                      ? `0 28px 60px -12px rgba(${item.accentRgb}, 0.45), 0 0 24px -6px rgba(${item.accentRgb}, 0.35), inset 0 1px 0 rgba(255,255,255,0.28)`
                      : partyMode
                        ? '0 20px 44px -10px rgba(163, 255, 18, 0.32), inset 0 1px 0 rgba(163,255,18,0.25)'
                        : '0 20px 44px -14px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.09)',
                  }}
                >
                  {/* Live 3D Specular Glare Sweep */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                    style={{
                      opacity: isHovered ? 1 : 0,
                      background: `radial-gradient(220px circle at ${tilt.gx}% ${tilt.gy}%, rgba(${item.accentRgb}, 0.28), rgba(255,255,255,0.06) 35%, transparent 70%)`,
                    }}
                  />

                  {/* Animated Top Luminous Edge */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px] rounded-full transition-opacity duration-300"
                    style={{
                      opacity: isHovered ? 1 : 0,
                      background: `linear-gradient(90deg, transparent, ${item.accent}, transparent)`,
                    }}
                  />

                  {/* Primary Row */}
                  <div className="relative z-10 flex items-center gap-3.5">
                    <span
                      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] text-[#D7E2EA] transition-all duration-300 group-hover:scale-110 group-hover:text-white"
                      style={{
                        backgroundColor: isHovered
                          ? `rgba(${item.accentRgb}, 0.28)`
                          : undefined,
                        borderColor: isHovered
                          ? `rgba(${item.accentRgb}, 0.75)`
                          : undefined,
                        boxShadow: isHovered
                          ? `0 0 18px rgba(${item.accentRgb}, 0.45)`
                          : undefined,
                      }}
                    >
                      <BrandIcon
                        id={item.id}
                        className="h-[1.15rem] w-[1.15rem]"
                      />
                    </span>

                    <div className="flex min-w-0 flex-1 flex-col text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                          {item.shortLabel}
                        </span>
                        <span
                          className="text-[10px] font-semibold tracking-[0.18em] transition-colors duration-200"
                          style={{
                            color: isHovered
                              ? item.accent
                              : 'rgba(215, 226, 234, 0.35)',
                          }}
                        >
                          {item.number}
                        </span>
                      </div>
                      <span className="truncate text-xs font-light tracking-wide text-[#D7E2EA]/60 transition-colors duration-200 group-hover:text-[#D7E2EA]">
                        {item.handle}
                      </span>
                    </div>

                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-[#D7E2EA]/70 transition-all duration-300 group-hover:rotate-12 group-hover:scale-110"
                      style={{
                        backgroundColor: isHovered ? item.accent : undefined,
                        borderColor: isHovered ? item.accent : undefined,
                        color: isHovered ? '#0C0C0C' : undefined,
                      }}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>

                  {/* Smoothly Expanding Interactive Drawer on Hover */}
                  <div
                    className="relative z-10 grid transition-all duration-300 ease-out"
                    style={{
                      gridTemplateRows: isHovered ? '1fr' : '0fr',
                      opacity: isHovered ? 1 : 0,
                      marginTop: isHovered ? '0.65rem' : '0rem',
                    }}
                  >
                    <div className="overflow-hidden">
                      <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                        <span className="text-[11px] font-light tracking-wide text-[#D7E2EA]/80">
                          {item.tagline}
                        </span>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#0C0C0C]"
                          style={{ backgroundColor: item.accent }}
                        >
                          {item.cta}
                        </span>
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            </Magnet>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

// Mobile U-arc orbital offsets (6 symmetric orbs cradling the 3D floating head)
const MOBILE_ARC_OFFSETS = [
  { y: -22, bobDelay: 0 },
  { y: -4, bobDelay: 0.35 },
  { y: 9, bobDelay: 0.7 },
  { y: 9, bobDelay: 1.05 },
  { y: -4, bobDelay: 1.4 },
  { y: -22, bobDelay: 1.75 },
];

export const FloatingSocialOrbit: React.FC<FloatingSocialOrbitProps> = ({
  items,
  partyMode = false,
  onHoverStart,
  onHoverEnd,
}) => {
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [hoveredItem, setHoveredItem] = useState<SocialLinkItem | null>(null);
  const [mobileIndex, setMobileIndex] = useState<number>(0);
  const [shockwave, setShockwave] = useState({ id: 0, power: 1 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      setMouse({ x: nx, y: ny });
    };
    const onShockwave = (e: Event) => {
      const detail = (e as CustomEvent<{ power?: number }>).detail;
      setShockwave((prev) => ({
        id: prev.id + 1,
        power: detail?.power ?? 1,
      }));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('portrait-shockwave', onShockwave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('portrait-shockwave', onShockwave);
    };
  }, []);

  const handleEnter = (item: SocialLinkItem) => {
    soundEngine.playTick();
    setHoveredItem(item);
    onHoverStart(item);
  };

  const handleLeave = () => {
    setHoveredItem(null);
    onHoverEnd();
  };

  const activeMobileItem = items[mobileIndex] || items[0];

  const handleMobileOrbTap = (item: SocialLinkItem, idx: number) => {
    soundEngine.playTick();
    if (idx === mobileIndex) {
      // Second tap on active orb opens the social network directly
      window.open(item.url, '_blank', 'noopener,noreferrer');
      return;
    }
    setMobileIndex(idx);
    onHoverStart(item);
    window.setTimeout(() => onHoverEnd(), 1600);
  };

  // Graceful quadratic curve from hovered pill anchor to 3D head center (50, 48)
  const beamPath = hoveredItem
    ? (() => {
        const [x1, y1] = hoveredItem.anchor;
        const x2 = 50;
        const y2 = 48;
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2 - (y1 > 75 ? 4 : 6);
        return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
      })()
    : '';

  return (
    <>
      {/* Physical Shockwave Ring emanating behind 3D head on hard pull / pop / sneeze */}
      {shockwave.id > 0 && (
        <div
          key={shockwave.id}
          aria-hidden="true"
          className="shockwave-ring pointer-events-none absolute left-1/2 top-[46%] z-[5] h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#A3FF12]/45"
        />
      )}

      {/* Desktop Energy Tether SVG Layer — BEHIND 3D head (z-[6] < z-10) */}
      <div className="pointer-events-none absolute inset-0 z-[6] hidden items-center justify-center md:flex">
        <div className="relative h-full w-full max-w-[105rem]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <AnimatePresence>
              {hoveredItem && (
                <motion.g
                  key={hoveredItem.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <motion.path
                    d={beamPath}
                    fill="none"
                    stroke={hoveredItem.accent}
                    strokeWidth="0.7"
                    strokeOpacity="0.28"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    exit={{ pathLength: 0 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                  />
                  <motion.path
                    d={beamPath}
                    fill="none"
                    stroke={hoveredItem.accent}
                    strokeWidth="0.2"
                    strokeDasharray="1.2 1.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, strokeDashoffset: 0 }}
                    animate={{ pathLength: 1, strokeDashoffset: -12 }}
                    transition={{
                      pathLength: { duration: 0.32, ease: 'easeOut' },
                      strokeDashoffset: {
                        duration: 1.4,
                        repeat: Infinity,
                        ease: 'linear',
                      },
                    }}
                  />
                  <circle
                    cx={hoveredItem.anchor[0]}
                    cy={hoveredItem.anchor[1]}
                    r="0.55"
                    fill={hoveredItem.accent}
                  />
                </motion.g>
              )}
            </AnimatePresence>
          </svg>
        </div>
      </div>

      {/* Desktop: Center-anchored stage for the 5 floating interactive satellites */}
      <div className="pointer-events-none absolute inset-0 z-20 hidden items-center justify-center md:flex">
        <div className="relative h-full w-full max-w-[105rem]">
          <nav
            aria-label="Official social links"
            className="pointer-events-none relative h-full w-full"
          >
            {items.map((item, idx) => (
              <OrbitSatellite
                key={item.id}
                item={item}
                idx={idx}
                mouse={mouse}
                hoveredId={hoveredItem?.id ?? null}
                shockwave={shockwave}
                partyMode={partyMode}
                onEnter={handleEnter}
                onLeave={handleLeave}
              />
            ))}
          </nav>
        </div>
      </div>

      {/* Mobile: Completely Remodeled Orbital Arc + Interactive Spotlight Card */}
      <div className="relative z-20 mx-auto flex w-full max-w-[390px] flex-col items-center px-5 md:hidden">
        {/* U-shaped floating orbital arc of 5 circular glass brand orbs cradling Lusca's 3D head */}
        <div className="relative mb-6 flex w-full items-center justify-between pt-4">
          {/* Subtle glowing orbital arc hairline */}
          <svg
            viewBox="0 0 340 60"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-3 h-14 w-[calc(100%-1rem)]"
          >
            <path
              d="M 14 14 Q 170 64 326 14"
              stroke="rgba(215, 226, 234, 0.14)"
              strokeWidth="1.2"
              strokeDasharray="3 5"
            />
          </svg>

          {items.map((item, idx) => {
            const isSelected = idx === mobileIndex;
            const arc = MOBILE_ARC_OFFSETS[idx] || { y: 0, bobDelay: 0 };

            return (
              <motion.div
                key={item.id}
                style={{ y: arc.y }}
                animate={{
                  y: [arc.y - 3, arc.y + 3, arc.y - 3],
                }}
                transition={{
                  duration: 4.4,
                  delay: arc.bobDelay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="relative z-10 flex flex-col items-center"
              >
                <button
                  type="button"
                  onClick={() => handleMobileOrbTap(item, idx)}
                  aria-label={`Select ${item.shortLabel}`}
                  aria-pressed={isSelected}
                  className="relative flex h-[48px] w-[48px] items-center justify-center rounded-full border backdrop-blur-xl transition-all duration-300 active:scale-90"
                  style={{
                    backgroundColor: isSelected
                      ? `rgba(${item.accentRgb}, 0.22)`
                      : 'rgba(18, 18, 20, 0.88)',
                    borderColor: isSelected
                      ? item.accent
                      : 'rgba(255, 255, 255, 0.14)',
                    color: isSelected ? '#FFFFFF' : '#D7E2EA',
                    transform: isSelected ? 'scale(1.14)' : 'scale(1)',
                    boxShadow: isSelected
                      ? `0 0 26px rgba(${item.accentRgb}, 0.5), inset 0 1px 0 rgba(255,255,255,0.35)`
                      : '0 14px 28px -8px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.1)',
                  }}
                >
                  <BrandIcon id={item.id} className="h-5 w-5" />
                  {isSelected && (
                    <span
                      className="absolute -bottom-2 h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: item.accent,
                        boxShadow: `0 0 8px ${item.accent}`,
                      }}
                    />
                  )}
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Active Spotlight Social Card — morphs smoothly per selected orb */}
        <div className="w-full">
          <AnimatePresence mode="wait">
            <motion.a
              key={activeMobileItem.id}
              href={activeMobileItem.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-[24px] border bg-[#111214]/90 p-3.5 backdrop-blur-2xl active:scale-[0.98]"
              style={{
                borderColor: `rgba(${activeMobileItem.accentRgb}, 0.5)`,
                boxShadow: `0 20px 44px -14px rgba(${activeMobileItem.accentRgb}, 0.38), inset 0 1px 0 rgba(255,255,255,0.18)`,
              }}
            >
              {/* Subtle radial glow wash */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(220px circle at 15% 50%, rgba(${activeMobileItem.accentRgb}, 0.2), transparent 70%)`,
                }}
              />

              {/* Top luminous edge */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px]"
                style={{
                  background: `linear-gradient(90deg, transparent, ${activeMobileItem.accent}, transparent)`,
                }}
              />

              <div className="relative z-10 flex min-w-0 items-center gap-3">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-white"
                  style={{
                    backgroundColor: `rgba(${activeMobileItem.accentRgb}, 0.22)`,
                    borderColor: `rgba(${activeMobileItem.accentRgb}, 0.65)`,
                  }}
                >
                  <BrandIcon id={activeMobileItem.id} className="h-5 w-5" />
                </span>

                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                      {activeMobileItem.shortLabel}
                    </span>
                    <span
                      className="text-[10px] font-semibold tracking-[0.16em]"
                      style={{ color: activeMobileItem.accent }}
                    >
                      {activeMobileItem.number}
                    </span>
                  </div>
                  <span className="truncate text-[11px] font-light text-[#D7E2EA]/75">
                    {activeMobileItem.handle}
                  </span>
                  <span className="truncate text-[10px] font-light text-[#D7E2EA]/45">
                    {activeMobileItem.tagline}
                  </span>
                </div>
              </div>

              <span
                className="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0C0C0C]"
                style={{ backgroundColor: activeMobileItem.accent }}
              >
                <span>Open</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </motion.a>
          </AnimatePresence>
        </div>
      </div>
    </>
  );
};
