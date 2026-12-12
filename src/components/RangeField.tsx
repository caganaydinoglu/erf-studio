import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  hint?: string;
}

export default function RangeField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  formatValue,
  hint,
}: RangeFieldProps) {
  const ratio = max > min ? (value - min) / (max - min) : 0;
  const fill = `${Math.min(100, Math.max(0, ratio * 100))}%`;
  const style = { '--fill': fill } as CSSProperties;
  const display = formatValue ? formatValue(value) : String(value);

  const decimals = (() => {
    const text = String(step);
    if (text.includes('e-')) {
      return Math.min(12, Number(text.split('e-')[1] ?? 0));
    }
    const fraction = text.split('.')[1];
    return fraction ? fraction.length : 0;
  })();
  const roundedValue = Number(value.toFixed(decimals));

  // The text input keeps a string draft so partial entries such as "0." stay
  // editable. While focused the draft is authoritative; otherwise it follows
  // the model (slider, preset, or number entry).
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string>(() => String(roundedValue));

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setDraft(String(roundedValue));
    }
  }, [roundedValue]);

  function commit(next: string): void {
    const parsed = Number(next);
    if (next.trim() === '') {
      return;
    }
    if (Number.isFinite(parsed)) {
      onChange(Math.min(max, Math.max(min, parsed)));
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-3">
        <label className="text-[12.5px] font-medium leading-tight text-ink">{label}</label>
        <div className="flex items-baseline gap-1.5">
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            value={draft}
            aria-label={label}
            onFocus={() => setDraft(String(roundedValue))}
            onChange={(event) => {
              const next = event.target.value;
              if (!/^-?\d*\.?\d*$/.test(next)) {
                return;
              }
              setDraft(next);
              commit(next);
            }}
            onBlur={() => {
              commit(draft);
              setDraft(String(roundedValue));
            }}
            className="mono w-[86px] rounded-md border border-line bg-surface px-2 py-1 text-right text-[12px] text-ink outline-none transition-colors focus:border-accent"
          />
          <span className="w-14 shrink-0 whitespace-nowrap text-[11.5px] text-muted">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        className="erf-range"
        style={style}
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))}
        aria-label={`${label} slider`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="mt-1 flex items-start justify-between gap-3">
        <span className="mono text-[11px] text-muted">{formatValue ? display : `${min} – ${max}`}</span>
        {hint ? <span className="text-right text-[11px] leading-tight text-muted">{hint}</span> : null}
      </div>
    </div>
  );
}
