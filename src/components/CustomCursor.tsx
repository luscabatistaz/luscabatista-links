import React, { useEffect, useRef, useState } from 'react';

type CursorMode = 'default' | 'pointer' | 'link' | 'grab' | 'grabbing';

interface CursorState {
  mode: CursorMode;
  label: string;
  accent: string;
}

export const CustomCursor: React.FC = () => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);

  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<CursorState>({
    mode: 'default',
    label: '',
    accent: '#A3FF12',
  });

  const posRef = useRef({
    mx: -100,
    my: -100,
    rx: -100,
    ry: -100,
  });

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!mq.matches) return;
    setEnabled(true);
    document.documentElement.classList.add('has-custom-cursor');

    let rafId = 0;
    let isPressed = false;
    let isDraggingFace = false;
    let isOverFace = false;

    const resolveTarget = (el: Element | null): CursorState => {
      if (isDraggingFace) {
        return { mode: 'grabbing', label: 'PULL', accent: '#A3FF12' };
      }
      if (el) {
        const customEl = el.closest('[data-cursor]') as HTMLElement | null;
        if (customEl) {
          const mode = (customEl.dataset.cursor as CursorMode) || 'pointer';
          const label = customEl.dataset.cursorLabel || '';
          const accent = customEl.dataset.cursorAccent || '#A3FF12';
          return { mode, label, accent };
        }

        const clickable = el.closest('a, button');
        if (clickable) {
          return { mode: 'pointer', label: '', accent: '#A3FF12' };
        }
      }

      if (isOverFace) {
        return { mode: 'grab', label: 'DRAG', accent: '#A3FF12' };
      }

      return { mode: 'default', label: '', accent: '#A3FF12' };
    };

    const onMove = (e: PointerEvent) => {
      posRef.current.mx = e.clientX;
      posRef.current.my = e.clientY;
      setVisible(true);

      const target = document.elementFromPoint(e.clientX, e.clientY);
      const next = resolveTarget(target);
      setState((prev) =>
        prev.mode === next.mode &&
        prev.label === next.label &&
        prev.accent === next.accent
          ? prev
          : next
      );
    };

    const onDown = (e: PointerEvent) => {
      isPressed = true;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const faceEl = target?.closest('[data-cursor="grab"]');
      if (faceEl) {
        isDraggingFace = true;
        setState({ mode: 'grabbing', label: 'PULL', accent: '#A3FF12' });
      }

      // Click ripple pulse
      const ripple = rippleRef.current;
      if (ripple) {
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        ripple.classList.remove('cursor-ripple-active');
        void ripple.offsetWidth;
        ripple.classList.add('cursor-ripple-active');
      }
    };

    const onUp = (e: PointerEvent) => {
      isPressed = false;
      isDraggingFace = false;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      setState(resolveTarget(target));
    };

    const onLeave = () => {
      setVisible(false);
    };

    const onFaceDragEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ state: 'idle' | 'grab' | 'grabbing' }>)
        .detail;
      if (!detail) return;
      if (detail.state === 'grabbing') {
        isDraggingFace = true;
        isOverFace = true;
        setState({ mode: 'grabbing', label: 'PULL', accent: '#A3FF12' });
      } else if (detail.state === 'grab') {
        isDraggingFace = false;
        isOverFace = true;
        const target = document.elementFromPoint(
          posRef.current.mx,
          posRef.current.my
        );
        setState(resolveTarget(target));
      } else {
        isDraggingFace = false;
        isOverFace = false;
        const target = document.elementFromPoint(
          posRef.current.mx,
          posRef.current.my
        );
        setState(resolveTarget(target));
      }
    };

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const p = posRef.current;
      p.rx += (p.mx - p.rx) * 0.18;
      p.ry += (p.my - p.ry) * 0.18;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${p.mx}px, ${p.my}px, 0) translate(-50%, -50%) scale(${isPressed ? 0.7 : 1})`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${p.rx}px, ${p.ry}px, 0) translate(-50%, -50%) scale(${isPressed ? 0.88 : 1})`;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('portrait-cursor', onFaceDragEvent);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('portrait-cursor', onFaceDragEvent);
    };
  }, []);

  if (!enabled) return null;

  const hasLabel = Boolean(state.label);
  const ringSize =
    state.mode === 'link'
      ? 72
      : state.mode === 'grab' || state.mode === 'grabbing'
        ? 64
        : state.mode === 'pointer'
          ? 48
          : 34;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
      style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.2s ease' }}
    >
      {/* Click Ripple */}
      <div
        ref={rippleRef}
        className="cursor-ripple pointer-events-none fixed left-0 top-0 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#A3FF12] opacity-0"
      />

      {/* Smooth Trailing Outer Reticle / Pill */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 flex items-center justify-center rounded-full backdrop-blur-[2px]"
        style={{
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          border: `1.5px solid ${
            state.mode === 'default'
              ? 'rgba(215, 226, 234, 0.45)'
              : state.accent
          }`,
          backgroundColor:
            state.mode === 'link' ||
            state.mode === 'grab' ||
            state.mode === 'grabbing'
              ? 'rgba(12, 12, 14, 0.72)'
              : state.mode === 'pointer'
                ? 'rgba(163, 255, 18, 0.08)'
                : 'transparent',
          boxShadow:
            state.mode === 'default'
              ? 'none'
              : `0 0 24px -4px ${state.accent}66`,
          transition:
            'width 0.24s cubic-bezier(0.22, 1, 0.36, 1), height 0.24s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease',
          willChange: 'transform, width, height',
        }}
      >
        {hasLabel && (
          <span
            className="text-[9px] font-semibold uppercase tracking-[0.2em]"
            style={{ color: state.accent }}
          >
            {state.label}
          </span>
        )}
      </div>

      {/* Crisp Zero-Lag Precision Core Dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 rounded-full"
        style={{
          width: hasLabel ? '4px' : '6px',
          height: hasLabel ? '4px' : '6px',
          backgroundColor: state.accent,
          boxShadow: `0 0 10px ${state.accent}`,
          opacity: hasLabel ? 0 : 1,
          transition:
            'opacity 0.16s ease, width 0.16s ease, height 0.16s ease, background-color 0.2s ease',
          willChange: 'transform',
        }}
      />
    </div>
  );
};
