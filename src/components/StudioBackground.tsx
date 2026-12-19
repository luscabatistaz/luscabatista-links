import React, { useEffect, useRef } from 'react';

interface StudioBackgroundProps {
  partyMode?: boolean;
}

export const StudioBackground: React.FC<StudioBackgroundProps> = ({
  partyMode = false,
}) => {
  const gridHighlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let curX = targetX;
    let curY = targetY;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      curX += (targetX - curX) * 0.1;
      curY += (targetY - curY) * 0.1;
      if (gridHighlightRef.current) {
        gridHighlightRef.current.style.setProperty('--mx', `${curX}px`);
        gridHighlightRef.current.style.setProperty('--my', `${curY}px`);
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#0C0C0C]"
    >
      {/* Pure obsidian cyclorama depth (no circular aura behind the head) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #101113 0%, #0C0C0C 38%, #0B0B0C 80%, #080809 100%)',
        }}
      />

      {/* Base Architectural Hairline Grid */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: partyMode ? 0.55 : 0.28,
          backgroundImage: partyMode
            ? 'linear-gradient(to right, rgba(163, 255, 18, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(163, 255, 18, 0.22) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(215, 226, 234, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(215, 226, 234, 0.09) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(ellipse 88% 82% at 50% 48%, black 18%, transparent 86%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 88% 82% at 50% 48%, black 18%, transparent 86%)',
        }}
      />

      {/* Party Mode Rhythmic Lime Grid Pulse */}
      {partyMode && (
        <div
          className="party-grid-pulse absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(163, 255, 18, 0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(163, 255, 18, 0.34) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage:
              'radial-gradient(ellipse 92% 88% at 50% 48%, black 22%, transparent 90%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 92% 88% at 50% 48%, black 22%, transparent 90%)',
          }}
        />
      )}

      {/* Interactive Cursor-Lit Grid Accent */}
      <div
        ref={gridHighlightRef}
        className="absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(163, 255, 18, 0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(163, 255, 18, 0.18) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage:
            'radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), black 0%, transparent 72%)',
          WebkitMaskImage:
            'radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), black 0%, transparent 72%)',
        }}
      />

      {/* Whisper-soft edge vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 88% at 50% 46%, transparent 58%, rgba(0, 0, 0, 0.48) 100%)',
        }}
      />

      {/* Ultra-fine editorial film grain */}
      <div className="studio-grain absolute inset-0 opacity-[0.032] mix-blend-overlay" />
    </div>
  );
};
