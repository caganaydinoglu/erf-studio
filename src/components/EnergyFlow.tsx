import type { ReactNode } from 'react';
import InfoTip from './InfoTip';
import type { ScenarioResult } from '../lib/thermo';

interface EnergyFlowProps {
  result: ScenarioResult;
}

const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

function mwh(kwh: number): string {
  return `${nf1.format(kwh / 1_000)} MWh`;
}

function share(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, part / whole));
}

function Node({
  step,
  title,
  value,
  detail,
  meter,
  meterLabel,
  tone = 'neutral',
  children,
}: {
  step: number;
  title: string;
  value: string;
  detail: string;
  meter?: number;
  meterLabel?: string;
  tone?: 'neutral' | 'positive' | 'accent';
  children?: ReactNode;
}) {
  const meterColor =
    tone === 'positive' ? 'bg-positive' : tone === 'accent' ? 'bg-accent' : 'bg-muted/60';

  return (
    <div className="relative min-w-0 rounded-xl border border-line bg-raised/70 p-3">
      {step > 1 ? (
        <svg
          className="absolute -left-[13px] top-1/2 hidden -translate-y-1/2 text-muted/50 lg:block"
          width="14"
          height="12"
          viewBox="0 0 14 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 6h10M8 2.5 11.5 6 8 9.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
      <p className="text-[11px] font-medium text-muted">Stage {step} of 4</p>
      <p className="mt-1 text-[11.5px] font-medium text-muted">{title}</p>
      <p className="mono mt-1.5 text-[17px] font-semibold leading-none text-ink">{value}</p>
      <p className="mt-1.5 text-[11.5px] leading-snug text-muted">{detail}</p>
      {meter !== undefined ? (
        <>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${meterColor}`}
              style={{ width: `${meter * 100}%` }}
            />
          </div>
          {meterLabel ? (
            <p className="mt-1.5 text-[11px] text-muted">{meterLabel}</p>
          ) : null}
        </>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Thermodynamic pipeline: IT load → captured waste heat → heat pump →
 * district heating, plus the curtailed summer branch. Values are annual
 * source-side energies from the engine, so the bars always obey the same
 * First-Law balance used by the KPI cards.
 */
export default function EnergyFlow({ result }: EnergyFlowProps) {
  const itAverageKw = result.energy.itEnergyKwh / 8_760;
  const supplyKwh = result.offTake.annualSupplyKwh;
  const usedKwh = result.firstLaw.sourceHeatKwh;
  const compressorKwh = result.firstLaw.compressorKwh;
  const deliveredKwh = result.firstLaw.deliveredHeatKwh;
  const curtailedKwh = result.offTake.annualCurtailedKwh;
  const unmetKwh = result.offTake.annualUnmetKwh;
  const cop = result.heatPump.cop;
  const isDirect = result.heatPump.mode === 'direct-exchange';

  const capturedShare = share(usedKwh, supplyKwh);
  const curtailedShare = share(curtailedKwh, supplyKwh);
  const upgradePotential = supplyKwh * result.offTake.heatMultiplier;
  const networkShare = share(deliveredKwh, upgradePotential);

  return (
    <section className="card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1">
            <h2 className="text-[15px] font-semibold text-ink">Energy flow</h2>
            <InfoTip label="energy flow">
              Four stages in one line: the electricity that feeds IT, the share of its heat that
              can be captured, the heat-pump upgrade, and what the district network finally takes.
              The warning-coloured share is heat that is rejected when demand is low.
            </InfoTip>
          </div>
          <p className="mt-1 max-w-[68ch] text-[12px] leading-relaxed text-muted">
            IT power becomes low-grade heat. The heat pump upgrades it, and the district network
            takes what it can. Summer surplus is rejected, which is why annual ERF stays below its
            potential.
          </p>
          {isDirect ? (
            <p className="mt-2 inline-flex rounded-md border border-accent/35 bg-accent/[0.06] px-2 py-1 text-[11.5px] font-medium text-accent">
              Direct heat exchange · heat pump bypassed
            </p>
          ) : null}
        </div>
        <span
          data-print-hide
          className="rounded-md border border-line px-2 py-1 text-[11px] font-medium text-muted"
        >
          Annual averages · live
        </span>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-3">
        <Node
          step={1}
          title="IT load"
          value={`${nf0.format(itAverageKw)} kW`}
          detail={`${mwh(result.energy.itEnergyKwh)} electricity per year`}
        />
        <Node
          step={2}
          title="Captured waste heat Q_in"
          value={mwh(usedKwh)}
          detail={`${mwh(supplyKwh)} available · ${nf0.format(capturedShare * 100)}% used`}
          meter={capturedShare}
          meterLabel="Share of captured heat used"
          tone="positive"
        />
        <Node
          step={3}
          title="Heat pump"
          value={isDirect ? 'Direct' : `COP ${nf1.format(cop ?? 0)}`}
          detail={
            isDirect
              ? 'No compressor · bypassed'
              : `+${mwh(compressorKwh)} compressor electricity`
          }
        >
          <p className="mono mt-1 text-[11px] text-muted">
            {nf1.format(result.heatPump.tEvapK - 273.15)} →{' '}
            {nf1.format(result.heatPump.tCondK - 273.15)} °C evap/cond
          </p>
        </Node>
        <Node
          step={4}
          title="District heating Q_out"
          value={mwh(deliveredKwh)}
          detail={`${nf0.format(networkShare * 100)}% of the upgraded potential`}
          meter={networkShare}
          meterLabel={
            unmetKwh > 0.5 ? `${mwh(unmetKwh)} demand unmet` : 'All annual demand met'
          }
          tone="accent"
        />
      </div>

      <div className="mt-3 rounded-xl border border-line bg-surface p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-medium text-ink">Where the captured heat goes</p>
          <p className="text-[11.5px] text-muted">
            {nf0.format(capturedShare * 100)}% delivered · {nf0.format(curtailedShare * 100)}%
            curtailed
          </p>
        </div>
        <div className="mt-2.5 flex h-3 overflow-hidden rounded-full bg-[var(--track)]">
          <div
            className="h-full bg-accent transition-all duration-300 ease-out"
            style={{ width: `${capturedShare * 100}%` }}
            title="Source heat delivered to the district network"
          />
          <div
            className="h-full bg-warning/70 transition-all duration-300 ease-out"
            style={{ width: `${curtailedShare * 100}%` }}
            title="Source heat curtailed to the cooling tower"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" />
            Delivered to network · {mwh(usedKwh)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-warning/70" />
            Summer curtailed / cooling tower · {mwh(curtailedKwh)}
          </span>
        </div>
      </div>
    </section>
  );
}
