import { useState, type ReactNode } from 'react';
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
  const [showSchematic, setShowSchematic] = useState(true);
  const [hasHeroImage, setHasHeroImage] = useState(true);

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

  const evapC = nf1.format(result.heatPump.tEvapK - 273.15);
  const condC = nf1.format(result.heatPump.tCondK - 273.15);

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
        <div data-print-hide className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSchematic((s) => !s)}
            className="rounded-md border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            {showSchematic ? 'Hide schematic' : 'Show schematic'}
          </button>
          <span className="rounded-md border border-line px-2 py-1 text-[11px] font-medium text-muted">
            Annual averages · live
          </span>
        </div>
      </div>

      {showSchematic ? (
        <div
          data-print-hide
          className={`mt-4 grid gap-3 overflow-hidden rounded-xl border border-line bg-[#14161a] p-3 text-[#eceae4] ${
            hasHeroImage ? 'lg:grid-cols-12' : ''
          }`}
        >
          <div className={hasHeroImage ? 'lg:col-span-7' : ''}>
            <svg
              viewBox="0 0 720 190"
              className="h-auto w-full select-none"
              role="img"
              aria-label="Animated thermodynamic waste-heat recovery pipeline"
            >
              <defs>
                <pattern id="erf-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="rgba(255,255,255,0.045)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="720" height="190" rx="8" fill="url(#erf-grid)" />

              {/* Track lines */}
              <path
                d="M 150 75 L 220 75"
                fill="none"
                stroke="rgba(111,211,166,0.22)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M 340 75 L 405 75"
                fill="none"
                stroke="rgba(240,113,79,0.22)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M 525 75 L 585 75"
                fill="none"
                stroke="rgba(240,113,79,0.28)"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Curtailed cooling tower branch */}
              {curtailedKwh > 0.5 ? (
                <>
                  <path
                    d="M 280 112 L 280 148 L 405 148"
                    fill="none"
                    stroke="rgba(231,192,106,0.2)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 280 112 L 280 148 L 405 148"
                    fill="none"
                    stroke="#e7c06a"
                    strokeWidth="2"
                    strokeDasharray="6 12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="flow-line"
                  />
                </>
              ) : null}

              {/* Animated flow pulses */}
              <path
                d="M 150 75 L 220 75"
                fill="none"
                stroke="#6fd3a6"
                strokeWidth="2.4"
                strokeDasharray="6 12"
                strokeLinecap="round"
                className="flow-line"
              />
              <path
                d="M 340 75 L 405 75"
                fill="none"
                stroke={isDirect ? '#6fd3a6' : '#f0714f'}
                strokeWidth="2.4"
                strokeDasharray="6 12"
                strokeLinecap="round"
                className="flow-line"
              />
              <path
                d="M 525 75 L 585 75"
                fill="none"
                stroke="#f0714f"
                strokeWidth="2.8"
                strokeDasharray="6 12"
                strokeLinecap="round"
                className="flow-line"
              />

              {/* Box 1: Data Centre IT */}
              <g transform="translate(18, 36)">
                <rect width="132" height="78" rx="8" fill="#1b1e24" stroke="#30353d" strokeWidth="1.2" />
                <text x="12" y="20" fill="#a3a7ae" fontSize="9.5" fontWeight="600">
                  DATA CENTRE IT
                </text>
                <text x="12" y="44" fill="#eceae4" fontSize="15" fontWeight="700">
                  {nf0.format(itAverageKw)} kW
                </text>
                <text x="12" y="62" fill="#6fd3a6" fontSize="10">
                  {mwh(result.energy.itEnergyKwh)}/yr
                </text>
              </g>

              {/* Box 2: Captured Source Heat */}
              <g transform="translate(220, 36)">
                <rect width="120" height="78" rx="8" fill="#1b1e24" stroke="#30353d" strokeWidth="1.2" />
                <text x="12" y="20" fill="#a3a7ae" fontSize="9.5" fontWeight="600">
                  CAPTURED Q_in
                </text>
                <text x="12" y="44" fill="#6fd3a6" fontSize="15" fontWeight="700">
                  {mwh(usedKwh)}
                </text>
                <text x="12" y="62" fill="#a3a7ae" fontSize="10">
                  {nf0.format(capturedShare * 100)}% off-taken
                </text>
              </g>

              {/* Box 3: Heat Pump / Direct Exchanger */}
              <g transform="translate(405, 36)">
                <rect
                  width="120"
                  height="78"
                  rx="8"
                  fill="#1b1e24"
                  stroke={isDirect ? '#6fd3a6' : '#f0714f'}
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                />
                <text x="12" y="20" fill="#a3a7ae" fontSize="9.5" fontWeight="600">
                  {isDirect ? 'DIRECT EXCHANGE' : 'HEAT PUMP'}
                </text>
                <text x="12" y="44" fill="#f0714f" fontSize="15" fontWeight="700">
                  {isDirect ? 'Bypass' : `COP ${nf1.format(cop ?? 0)}`}
                </text>
                <text x="12" y="62" fill="#a3a7ae" fontSize="10">
                  {evapC}→{condC} °C
                </text>
              </g>

              {/* Box 4: District Heating */}
              <g transform="translate(585, 36)">
                <rect width="118" height="78" rx="8" fill="#1b1e24" stroke="#30353d" strokeWidth="1.2" />
                <text x="12" y="20" fill="#a3a7ae" fontSize="9.5" fontWeight="600">
                  DISTRICT HEAT
                </text>
                <text x="12" y="44" fill="#eceae4" fontSize="15" fontWeight="700">
                  {mwh(deliveredKwh)}
                </text>
                <text x="12" y="62" fill="#f0714f" fontSize="10">
                  Q_out delivered
                </text>
              </g>

              {/* Cooling Tower / Curtailed label */}
              {curtailedKwh > 0.5 ? (
                <g transform="translate(405, 130)">
                  <rect width="205" height="36" rx="6" fill="#22262d" stroke="#30353d" strokeWidth="1" />
                  <text x="12" y="22" fill="#e7c06a" fontSize="10.5" fontWeight="600">
                    Summer curtailed: {mwh(curtailedKwh)}
                  </text>
                </g>
              ) : null}
            </svg>
          </div>

          {hasHeroImage ? (
            <figure className="relative flex flex-col justify-center overflow-hidden rounded-lg border border-[#30353d] bg-[#1b1e24] lg:col-span-5">
              <img
                src={`${import.meta.env.BASE_URL}erf-architecture.jpg`}
                alt="Isometric view of a liquid-cooled data centre feeding a heat-pump plant, a district-heating network, a greenhouse and city buildings"
                width={1440}
                height={810}
                loading="lazy"
                decoding="async"
                className="aspect-[16/9] w-full object-cover"
                onError={() => setHasHeroImage(false)}
              />
              <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2">
                <p className="text-[11px] font-medium text-[#eceae4]">
                  Waste-heat recovery &amp; district-heating loop
                </p>
                <p className="text-[10px] text-[#a3a7ae]">
                  Liquid-cooled IT racks → heat pump → urban &amp; greenhouse sink
                </p>
              </figcaption>
            </figure>
          ) : null}
        </div>
      ) : null}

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
            {evapC} → {condC} °C evap/cond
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
