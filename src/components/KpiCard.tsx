import InfoTip from './InfoTip';

interface KpiCardProps {
  /** Short KPI code, e.g. PUE. */
  label: string;
  /** Full human name, e.g. Power Usage Effectiveness. */
  name: string;
  value: string;
  unit: string;
  description: string;
  explanation: string;
  meter?: { value: number; potential?: number; label?: string; potentialLabel?: string };
  emphasis?: boolean;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export default function KpiCard({
  label,
  name,
  value,
  unit,
  description,
  explanation,
  meter,
  emphasis = false,
}: KpiCardProps) {
  return (
    <article
      className={`card relative rounded-2xl p-4 transition-colors sm:p-5 ${
        emphasis ? 'border-accent/40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h3 className="text-[13px] font-semibold tracking-[0.01em] text-ink">{label}</h3>
            <InfoTip label={label}>{explanation}</InfoTip>
          </div>
          <p className="mt-0.5 truncate text-[11.5px] text-muted">{name}</p>
        </div>
        <span
          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${
            emphasis
              ? 'border-accent/35 bg-accent/10 text-accent'
              : 'border-line text-muted'
          }`}
        >
          estimate
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="mono text-[30px] font-semibold leading-none tracking-[-0.02em] text-ink">
          {value}
        </span>
        <span className="text-[12px] font-medium text-muted">{unit}</span>
      </div>

      <p className="mt-2.5 min-h-[34px] text-[12px] leading-snug text-muted">{description}</p>

      {meter ? (
        <div className="mt-3">
          <div className="relative h-2 overflow-hidden rounded-full bg-[var(--track)]">
            {meter.potential !== undefined ? (
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-muted/30 transition-all duration-300 ease-out"
                style={{ width: `${clamp01(meter.potential) * 100}%` }}
              />
            ) : null}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-accent transition-all duration-300 ease-out"
              style={{ width: `${clamp01(meter.value) * 100}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted">
            <span>{meter.label ?? 'actual'}</span>
            {meter.potential !== undefined ? (
              <span>
                {meter.potentialLabel ?? 'potential'} {Math.round(clamp01(meter.potential) * 100)}%
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}
