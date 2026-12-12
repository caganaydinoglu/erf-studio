import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

interface InfoTipProps {
  /** Short label used for the accessible button description. */
  label: string;
  children: ReactNode;
}

const TIP_WIDTH = 256;
const VIEWPORT_MARGIN = 12;

/**
 * Small, unobtrusive explanation affordance. Opens on hover or keyboard focus
 * and can be pinned open with a click. The panel is clamped inside the viewport
 * so it never gets clipped at the edge of the screen.
 */
export default function InfoTip({ label, children }: InfoTipProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [offset, setOffset] = useState(0);
  const containerRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const open = hovered || pinned;

  // Clamp the tooltip horizontally: it is anchored to the button's right edge
  // but may not leave the viewport.
  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    const button = buttonRef.current;
    const container = containerRef.current;
    if (!button || !container) {
      return;
    }
    const buttonRect = button.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const preferredLeft = buttonRect.right - TIP_WIDTH;
    const clampedLeft = Math.min(
      Math.max(preferredLeft, VIEWPORT_MARGIN),
      window.innerWidth - TIP_WIDTH - VIEWPORT_MARGIN,
    );
    setOffset(clampedLeft - containerRect.left);
  }, [open]);

  useEffect(() => {
    if (!pinned) {
      return;
    }
    function onPointerDown(event: PointerEvent): void {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setPinned(false);
      }
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setPinned(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pinned]);

  const style: CSSProperties = { position: 'absolute', top: '100%', left: offset, width: TIP_WIDTH };

  return (
    <span
      ref={containerRef}
      className="relative inline-flex align-middle"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        ref={buttonRef}
        type="button"
        data-print-hide
        aria-label={`What does ${label} mean?`}
        aria-expanded={open}
        onClick={() => setPinned((value) => !value)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted transition-colors hover:bg-raised hover:text-ink focus-visible:bg-raised"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none">
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="4.7" r="0.9" fill="currentColor" />
        </svg>
      </button>
      {open ? (
        <span
          role="tooltip"
          style={style}
          className="z-50 mt-1.5 rounded-xl border border-line bg-surface p-3 text-[12px] font-normal leading-relaxed text-muted shadow-popover"
        >
          {children}
        </span>
      ) : null}
    </span>
  );
}
