import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import KpiCard from './components/KpiCard';
import RangeField from './components/RangeField';
import InfoTip from './components/InfoTip';
import EnergyFlow from './components/EnergyFlow';
import BrandMark from './components/BrandMark';
import Verdict from './components/Verdict';
import HeatPumpVisual from './components/HeatPumpVisual';
import Faq from './components/Faq';
import {
  CashFlowChart,
  MonthlyChart,
  SensitivityChart,
  type ChartTheme,
  type SensitivityPoint,
} from './components/Charts';
import {
  evaluateScenario,
  monthlyProfileCsvTemplate,
  parseMonthlyProfileCsv,
  type EconomicsConfig,
  type FacilityConfig,
  type HeatPumpConfig,
  type ScenarioInput,
} from './lib/thermo';
import { DEFAULT_PRESET_ID, PRESETS, cloneScenario, getPreset } from './lib/presets';
import { REPORT_DISCLAIMER, buildCsvReport, buildJsonReport } from './lib/report';

const fmtInt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmt1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const fmt2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt3 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const fmtEuro = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const fmtEuroCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 2,
});

function payback(value: number | null): string {
  return value === null ? 'n/a' : `${fmt1.format(value)} yr`;
}

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function readInitialTheme(): ChartTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 text-muted transition-transform duration-300 ease-out ${
        open ? 'rotate-180' : ''
      }`}
    >
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Subhead({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-[12.5px] font-semibold text-ink">{children}</h3>;
}

function Stat({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'positive' | 'negative' | 'accent';
}) {
  const color =
    tone === 'positive'
      ? 'text-positive'
      : tone === 'negative'
        ? 'text-accent'
        : tone === 'accent'
          ? 'text-accent'
          : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-raised/60 px-3 py-2.5">
      <p className="text-[11.5px] text-muted">{label}</p>
      <p className={`mono mt-1 text-[15px] font-medium leading-tight ${color}`}>{value}</p>
      {sub ? <p className="mt-1 text-[11px] leading-tight text-muted">{sub}</p> : null}
    </div>
  );
}

function ComplianceRow({
  applied,
  title,
  detail,
}: {
  applied: boolean;
  title: string;
  detail: string;
}) {
  return (
    <div className="border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] font-medium text-ink">{title}</p>
        <span
          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
            applied
              ? 'border-accent/35 bg-accent/10 text-accent'
              : 'border-line bg-raised text-muted'
          }`}
        >
          {applied ? 'Applicable' : 'Not triggered'}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] leading-snug text-muted">{detail}</p>
    </div>
  );
}

function MethodologyBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3.5">
      <h3 className="text-[12.5px] font-semibold text-ink">{title}</h3>
      <div className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-muted">{children}</div>
    </div>
  );
}

function Equation({ children }: { children: ReactNode }) {
  return <p className="mono text-[12px] leading-relaxed text-ink/90">{children}</p>;
}

export default function App() {
  const [selectedPresetId, setSelectedPresetId] = useState(DEFAULT_PRESET_ID);
  const [input, setInput] = useState<ScenarioInput>(() =>
    cloneScenario(getPreset(DEFAULT_PRESET_ID).input),
  );
  const [isCustom, setIsCustom] = useState(false);
  const [tab, setTab] = useState<'facility' | 'heat' | 'economics'>('facility');
  const [sensitivityMode, setSensitivityMode] = useState<'price' | 'temperature'>('price');
  const [csvNotice, setCsvNotice] = useState<{ tone: 'ok' | 'error'; message: string } | null>(
    null,
  );
  const [theme, setTheme] = useState<ChartTheme>(readInitialTheme);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('erf-studio-theme', theme);
    } catch {
      /* Storage can be unavailable in private modes; the theme still applies. */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#14161a' : '#f7f5f0');
    }
  }, [theme]);

  const evaluation = useMemo(() => {
    try {
      return { result: evaluateScenario(input), error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : 'The scenario could not be evaluated.',
      };
    }
  }, [input]);

  const result = evaluation.result;
  const selectedPreset = getPreset(selectedPresetId);
  const scenarioName = isCustom ? 'Custom scenario' : selectedPreset.name;

  const priceSensitivity = useMemo<SensitivityPoint[]>(() => {
    const current = input.economics.heatPriceEurPerKwh;
    const start = Math.max(0.005, current * 0.35);
    const end = Math.max(current * 1.8, current + 0.02);
    const points: SensitivityPoint[] = [];
    for (let index = 0; index <= 12; index += 1) {
      const x = start + ((end - start) * index) / 12;
      try {
        const scenario = evaluateScenario({
          ...input,
          economics: { ...input.economics, heatPriceEurPerKwh: x },
        });
        points.push({
          x,
          payback: scenario.economics.simplePaybackYears,
          npv: scenario.economics.npv10Eur,
          cop: scenario.heatPump.cop,
        });
      } catch {
        points.push({ x, payback: null, npv: 0, cop: null });
      }
    }
    return points;
  }, [input]);

  const temperatureSensitivity = useMemo<SensitivityPoint[]>(() => {
    const source = input.heatPump.sourceTempC;
    const start = Math.max(source + 5, 30);
    const end = 95;
    const points: SensitivityPoint[] = [];
    for (let index = 0; index <= 10; index += 1) {
      const sink = start + ((end - start) * index) / 10;
      if (sink <= source) {
        continue;
      }
      try {
        const scenario = evaluateScenario({
          ...input,
          heatPump: { ...input.heatPump, sinkTempC: sink },
        });
        points.push({
          x: sink,
          payback: scenario.economics.simplePaybackYears,
          cop: scenario.heatPump.cop,
          npv: scenario.economics.npv10Eur,
        });
      } catch {
        points.push({ x: sink, payback: null, cop: null, npv: 0 });
      }
    }
    return points;
  }, [input]);

  function applyPreset(id: string): void {
    const preset = getPreset(id);
    setSelectedPresetId(id);
    setInput(cloneScenario(preset.input));
    setIsCustom(false);
    setCsvNotice(null);
  }

  function updateFacility<K extends keyof FacilityConfig>(key: K, value: number): void {
    setInput((previous) => ({
      ...previous,
      facility: { ...previous.facility, [key]: value },
    }));
    setIsCustom(true);
  }

  function updateHeatPump<K extends keyof HeatPumpConfig>(key: K, value: number): void {
    setInput((previous) => ({
      ...previous,
      heatPump: { ...previous.heatPump, [key]: value },
    }));
    setIsCustom(true);
  }

  function updateEconomics<K extends keyof EconomicsConfig>(key: K, value: number): void {
    setInput((previous) => ({
      ...previous,
      economics: { ...previous.economics, [key]: value },
    }));
    setIsCustom(true);
  }

  function updatePeakDemand(value: number): void {
    setInput((previous) => ({
      ...previous,
      offTake: { ...previous.offTake, peakDemandKw: value },
    }));
    setIsCustom(true);
  }

  function setSeasonal(seasonal: boolean): void {
    setInput((previous) => ({
      ...previous,
      offTake: { ...previous.offTake, seasonal },
    }));
    setIsCustom(true);
  }

  async function handleCsv(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const profile = parseMonthlyProfileCsv(text);
      setInput((previous) => ({
        ...previous,
        offTake: { ...previous.offTake, customProfile: profile },
      }));
      setIsCustom(true);
      setCsvNotice({
        tone: 'ok',
        message: `Loaded ${file.name}: 12 monthly rows. The built-in demand shape is bypassed.`,
      });
    } catch (error) {
      setCsvNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'CSV could not be parsed.',
      });
    } finally {
      event.target.value = '';
    }
  }

  function clearCustomProfile(): void {
    setInput((previous) => ({
      ...previous,
      offTake: { ...previous.offTake, customProfile: null },
    }));
    setCsvNotice(null);
  }

  function exportJson(): void {
    if (!result) {
      return;
    }
    const report = buildJsonReport(scenarioName, input, result);
    downloadText(
      `erf-studio-${slugify(scenarioName)}-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(report, null, 2),
      'application/json',
    );
  }

  function exportCsv(): void {
    if (!result) {
      return;
    }
    const csv = buildCsvReport(scenarioName, input, result);
    downloadText(
      `erf-studio-${slugify(scenarioName)}-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv',
    );
  }

  const currentPrice = input.economics.heatPriceEurPerKwh;
  const currentSink = input.heatPump.sinkTempC;
  const sourcePortion =
    result && result.firstLaw.deliveredHeatKwh > 0
      ? result.firstLaw.sourceHeatKwh / result.firstLaw.deliveredHeatKwh
      : 0;

  const isDirectExchange = result?.heatPump.mode === 'direct-exchange';
  const realCopLabel =
    !result || result.heatPump.cop === null ? 'Direct' : fmt2.format(result.heatPump.cop);
  const carnotCopLabel =
    !result || result.heatPump.copCarnot === null
      ? '—'
      : fmt1.format(result.heatPump.copCarnot);
  const evapTempC = result ? result.heatPump.tEvapK - 273.15 : null;
  const condTempC = result ? result.heatPump.tCondK - 273.15 : null;

  const temperatureLiftK = result
    ? result.heatPump.tCondK - result.heatPump.tEvapK
    : 0;
  const highLiftWarning = !isDirectExchange && temperatureLiftK > 55;
  const directCapexWarning = isDirectExchange && input.economics.capexEur > 600_000;

  return (
    <div id="top" className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <a href="#top" className="flex items-center gap-2" aria-label="CGN — Çağan Aydınoğlu">
              <BrandMark theme={theme} size={24} />
              <span className="text-[15px] font-bold tracking-[-0.01em] text-ink">CGN</span>
            </a>
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <span className="text-[13.5px] font-medium text-ink">ERF-Studio</span>
            <span className="hidden truncate text-[12px] text-muted lg:inline">
              Waste-heat recovery feasibility
            </span>
            <span className="hidden text-[12px] text-muted xl:inline">· Çağan Aydınoğlu</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              data-print-hide
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-raised hover:text-ink"
            >
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>
            <button
              type="button"
              data-print-hide
              onClick={() => window.print()}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-raised"
            >
              Print PDF
            </button>
            <button
              type="button"
              data-print-hide
              onClick={exportCsv}
              disabled={!result}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export CSV
            </button>
            <button
              type="button"
              data-print-hide
              onClick={exportJson}
              disabled={!result}
              className="rounded-lg bg-accent px-3 py-1.5 text-[12px] font-medium text-accent-ink transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export JSON
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-7 sm:px-6 sm:pt-9">
        <section className="flex flex-col gap-5 border-b border-line pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-muted">
              Data-centre energy systems · CGN · Çağan Aydınoğlu
            </p>
            <h1 className="mt-1.5 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">
              ERF-Studio
            </h1>
            <p className="mt-2 max-w-[72ch] text-[13.5px] leading-relaxed text-muted">
              Size a heat-pump waste-heat recovery scheme, check EU energy KPIs and see the
              business case. Every number updates in your browser as you edit the scenario.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <span className="rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted">
              EU/2023/1791
            </span>
            <span className="rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted">
              EU/2024/1364
            </span>
            <span className="rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted">
              Zero backend · engineering estimate
            </span>
          </div>
        </section>

        <section data-print-hide className="mt-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-ink">Scenario presets</h2>
            <p className="text-[12px] text-muted">Load one, then edit any value</p>
          </div>
          <div className="grid gap-2.5 md:grid-cols-3">
            {PRESETS.map((preset) => {
              const active = !isCustom && selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  aria-pressed={active}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-accent/50 bg-accent/[0.06]'
                      : 'border-line bg-surface hover:bg-raised'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-semibold text-ink">{preset.name}</span>
                    {active ? (
                      <span className="shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-medium text-accent-ink">
                        Selected
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11.5px] text-muted">Load</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] leading-snug text-muted">{preset.description}</p>
                  <p className="mono mt-3 text-[11.5px] text-muted">
                    {fmtInt.format(preset.input.facility.installedItPowerKw)} kW IT ·{' '}
                    {preset.input.heatPump.sourceTempC}→{preset.input.heatPump.sinkTempC} °C
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section data-print-layout className="mt-6 grid items-start gap-5 xl:grid-cols-[350px_minmax(0,1fr)]">
          <aside data-print-hide className="card rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Scenario setup</h2>
                <p className="mt-0.5 text-[12px] text-muted">Inputs in engineering units</p>
              </div>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  isCustom
                    ? 'border-accent/35 bg-accent/10 text-accent'
                    : 'border-line bg-raised text-muted'
                }`}
              >
                {isCustom ? 'Custom' : 'Preset'}
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Input groups"
              className="mt-4 grid grid-cols-3 gap-1 rounded-lg border border-line bg-raised p-1"
            >
              {(
                [
                  ['facility', 'Facility'],
                  ['heat', 'Heat'],
                  ['economics', 'Economics'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors ${
                    tab === id
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div key={tab} role="tabpanel" className="panel-in mt-5">
              {tab === 'facility' ? (
                <div className="space-y-5">
                  <div>
                    <Subhead>IT load & rated power</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Installed IT power"
                        value={input.facility.installedItPowerKw}
                        min={100}
                        max={20_000}
                        step={50}
                        unit="kW"
                        formatValue={(value) => `${fmtInt.format(value)} kW`}
                        hint="EU reporting screen: ≥ 500 kW"
                        onChange={(value) => updateFacility('installedItPowerKw', value)}
                      />
                      <RangeField
                        label="Total rated facility power"
                        value={input.facility.totalRatedPowerKw}
                        min={100}
                        max={30_000}
                        step={50}
                        unit="kW"
                        formatValue={(value) => `${fmtInt.format(value)} kW`}
                        hint="Feasibility screen: > 1 MW"
                        onChange={(value) => updateFacility('totalRatedPowerKw', value)}
                      />
                      <RangeField
                        label="Average IT load factor"
                        value={input.facility.itLoadFactor * 100}
                        min={10}
                        max={100}
                        step={1}
                        unit="%"
                        formatValue={(value) => `${fmtInt.format(value)}%`}
                        onChange={(value) => updateFacility('itLoadFactor', value / 100)}
                      />
                    </div>
                  </div>

                  <div>
                    <Subhead>Cooling, water & heat capture</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Cooling system COP"
                        value={input.facility.coolingCop}
                        min={2}
                        max={8}
                        step={0.1}
                        unit="COP"
                        formatValue={(value) => fmt1.format(value)}
                        hint="Used only for base PUE"
                        onChange={(value) => updateFacility('coolingCop', value)}
                      />
                      <RangeField
                        label="Non-cooling overhead"
                        value={input.facility.coolingOverheadFraction * 100}
                        min={0}
                        max={30}
                        step={1}
                        unit="% of IT"
                        formatValue={(value) => `${fmtInt.format(value)}%`}
                        onChange={(value) =>
                          updateFacility('coolingOverheadFraction', value / 100)
                        }
                      />
                      <RangeField
                        label="Annual water consumption"
                        value={input.facility.annualWaterM3}
                        min={0}
                        max={100_000}
                        step={100}
                        unit="m³/yr"
                        formatValue={(value) => `${fmtInt.format(value)} m³`}
                        onChange={(value) => updateFacility('annualWaterM3', value)}
                      />
                      <RangeField
                        label="Recoverable heat fraction"
                        value={input.facility.heatCaptureFraction * 100}
                        min={0}
                        max={100}
                        step={1}
                        unit="%"
                        formatValue={(value) => `${fmtInt.format(value)}%`}
                        hint="Share of IT heat captured"
                        onChange={(value) => updateFacility('heatCaptureFraction', value / 100)}
                      />
                    </div>
                  </div>

                  <div>
                    <Subhead>Renewable sourcing</Subhead>
                    <RangeField
                      label="Renewable share of base electricity"
                      value={input.facility.renewableShare * 100}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      formatValue={(value) => `${fmtInt.format(value)}%`}
                      onChange={(value) => updateFacility('renewableShare', value / 100)}
                    />
                  </div>
                </div>
              ) : null}

              {tab === 'heat' ? (
                <div className="space-y-5">
                  <div>
                    <Subhead>Heat-pump temperatures</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Waste-heat source temperature"
                        value={input.heatPump.sourceTempC}
                        min={-10}
                        max={80}
                        step={1}
                        unit="°C"
                        formatValue={(value) => `${fmtInt.format(value)} °C`}
                        onChange={(value) => updateHeatPump('sourceTempC', value)}
                      />
                      <RangeField
                        label="District-heating sink temperature"
                        value={input.heatPump.sinkTempC}
                        min={20}
                        max={95}
                        step={1}
                        unit="°C"
                        formatValue={(value) => `${fmtInt.format(value)} °C`}
                        hint="Above source = heat pump; below = direct exchange"
                        onChange={(value) => updateHeatPump('sinkTempC', value)}
                      />
                      <RangeField
                        label="Second-law efficiency ηII"
                        value={input.heatPump.secondLawEfficiency * 100}
                        min={20}
                        max={100}
                        step={1}
                        unit="%"
                        formatValue={(value) => `${fmtInt.format(value)}%`}
                        hint="Real COP = ηII × Carnot"
                        onChange={(value) =>
                          updateHeatPump('secondLawEfficiency', value / 100)
                        }
                      />
                      <RangeField
                        label="Exchanger approach ΔT"
                        value={input.heatPump.approachTempK}
                        min={0}
                        max={10}
                        step={0.5}
                        unit="K"
                        formatValue={(value) => `${fmt1.format(value)} K`}
                        hint="Evaporator below source, condenser above sink"
                        onChange={(value) => updateHeatPump('approachTempK', value)}
                      />
                      <RangeField
                        label="Heat-pump thermal capacity"
                        value={input.heatPump.maxThermalCapacityKw}
                        min={0}
                        max={20_000}
                        step={50}
                        unit="kW"
                        formatValue={(value) => `${fmtInt.format(value)} kW`}
                        hint="Caps monthly delivered heat"
                        onChange={(value) => updateHeatPump('maxThermalCapacityKw', value)}
                      />
                    </div>
                  </div>

                  <div>
                    <Subhead>District-heating off-take</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Peak district-heating demand"
                        value={input.offTake.peakDemandKw}
                        min={0}
                        max={20_000}
                        step={50}
                        unit="kW"
                        formatValue={(value) => `${fmtInt.format(value)} kW`}
                        hint={
                          input.offTake.customProfile ? 'Ignored: custom CSV active' : undefined
                        }
                        onChange={updatePeakDemand}
                      />
                      <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-raised/60 px-3 py-3">
                        <div>
                          <p className="text-[12.5px] font-medium text-ink">
                            Seasonal summer shutdown
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
                            June–August demand is zero in the built-in profile.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-label="Seasonal summer shutdown"
                          aria-checked={input.offTake.seasonal}
                          onClick={() => setSeasonal(!input.offTake.seasonal)}
                          className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
                            input.offTake.seasonal
                              ? 'border-accent bg-accent'
                              : 'border-line bg-[var(--track)]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-surface shadow-sm transition-all duration-300 ease-out ${
                              input.offTake.seasonal ? 'left-[22px]' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Subhead>Custom 12-month CSV</Subhead>
                    <div className="rounded-xl border border-dashed border-line bg-surface p-3">
                      <p className="text-[11.5px] leading-snug text-muted">
                        Upload{' '}
                        <span className="mono text-[11.5px] text-ink">
                          month,supply_kw,demand_kw
                        </span>{' '}
                        with exactly 12 rows. Header optional; semicolons and tabs work too.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded-md border border-line bg-raised px-2.5 py-1.5 text-[11.5px] font-medium text-ink transition-colors hover:bg-surface"
                        >
                          Load CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadText(
                              'erf-studio-monthly-profile-template.csv',
                              monthlyProfileCsvTemplate(),
                              'text/csv',
                            )
                          }
                          className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
                        >
                          Template
                        </button>
                        {input.offTake.customProfile ? (
                          <button
                            type="button"
                            onClick={clearCustomProfile}
                            className="rounded-md border border-accent/35 px-2.5 py-1.5 text-[11.5px] font-medium text-accent transition-colors hover:bg-accent/10"
                          >
                            Clear
                          </button>
                        ) : null}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        onChange={handleCsv}
                      />
                      {input.offTake.customProfile ? (
                        <p className="mt-3 text-[11.5px] font-medium text-positive">
                          Custom profile active
                        </p>
                      ) : null}
                      {csvNotice ? (
                        <p
                          className={`mt-2 text-[11.5px] leading-snug ${
                            csvNotice.tone === 'ok' ? 'text-positive' : 'text-accent'
                          }`}
                        >
                          {csvNotice.message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {tab === 'economics' ? (
                <div className="space-y-5">
                  <div>
                    <Subhead>Energy & heat prices</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Electricity price"
                        value={input.economics.electricityPriceEurPerKwh}
                        min={0.02}
                        max={0.5}
                        step={0.001}
                        unit="€/kWh"
                        formatValue={(value) => `€${fmt3.format(value)}`}
                        onChange={(value) =>
                          updateEconomics('electricityPriceEurPerKwh', value)
                        }
                      />
                      <RangeField
                        label="Heat sale price"
                        value={input.economics.heatPriceEurPerKwh}
                        min={0.005}
                        max={0.25}
                        step={0.001}
                        unit="€/kWh"
                        formatValue={(value) => `€${fmt3.format(value)}`}
                        onChange={(value) => updateEconomics('heatPriceEurPerKwh', value)}
                      />
                    </div>
                  </div>

                  <div>
                    <Subhead>Capital & operating cost</Subhead>
                    <div className="space-y-4">
                      <RangeField
                        label="Heat-recovery CAPEX"
                        value={input.economics.capexEur}
                        min={0}
                        max={20_000_000}
                        step={25_000}
                        unit="EUR"
                        formatValue={(value) => fmtEuroCompact.format(value)}
                        onChange={(value) => updateEconomics('capexEur', value)}
                      />
                      <RangeField
                        label="Annual O&M"
                        value={input.economics.annualOpexEur}
                        min={0}
                        max={2_000_000}
                        step={5_000}
                        unit="EUR/yr"
                        formatValue={(value) => fmtEuroCompact.format(value)}
                        onChange={(value) => updateEconomics('annualOpexEur', value)}
                      />
                      <RangeField
                        label="Discount rate"
                        value={input.economics.discountRate * 100}
                        min={0}
                        max={20}
                        step={0.5}
                        unit="%"
                        formatValue={(value) => `${fmt1.format(value)}%`}
                        hint="Used for 10-year NPV"
                        onChange={(value) => updateEconomics('discountRate', value / 100)}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Subhead>Avoided emissions</Subhead>
                    <RangeField
                      label="Displaced-heat emission factor"
                      value={input.economics.avoidedCo2KgPerKwhHeat}
                      min={0}
                      max={0.5}
                      step={0.01}
                      unit="kg/kWh"
                      formatValue={(value) => `${fmt2.format(value)} kg/kWh`}
                      hint="User-supplied; not an official factor"
                      onChange={(value) => updateEconomics('avoidedCo2KgPerKwhHeat', value)}
                    />
                    <RangeField
                      label="Grid electricity emission factor"
                      value={input.economics.gridElectricityCo2KgPerKwh}
                      min={0}
                      max={0.8}
                      step={0.01}
                      unit="kg/kWh"
                      formatValue={(value) => `${fmt2.format(value)} kg/kWh`}
                      hint="Subtracted from gross CO₂ on net electricity"
                      onChange={(value) =>
                        updateEconomics('gridElectricityCo2KgPerKwh', value)
                      }
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => applyPreset(selectedPresetId)}
                className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
              >
                Reset preset
              </button>
              <p className="text-right text-[11px] text-muted">Decimal point · SI core</p>
            </div>
          </aside>

          <div className="min-w-0 space-y-5">
            {evaluation.error ? (
              <div className="rounded-2xl border border-accent/40 bg-accent/[0.07] p-4 sm:p-5">
                <p className="text-[12px] font-semibold text-accent">Model error</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink">{evaluation.error}</p>
                <p className="mt-1 text-[12px] text-muted">
                  Adjust the heat-pump temperatures or another input.
                </p>
              </div>
            ) : null}

            {result ? (
              <>
                <Verdict result={result} input={input} scenarioName={scenarioName} />

                <EnergyFlow result={result} />

                <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                  <KpiCard
                    label="PUE"
                    name="Power Usage Effectiveness"
                    value={fmt2.format(result.kpis.pue)}
                    unit="ratio"
                    description="Total facility energy per unit of IT energy, including heat-pump power."
                    explanation="A PUE of 1.25 means every 1 kWh delivered to IT needs 0.25 kWh of cooling and overheads. Lower is better; 1.0 is the physical limit."
                    emphasis
                  />
                  <KpiCard
                    label="WUE"
                    name="Water Usage Effectiveness"
                    value={fmt2.format(result.kpis.wueLitersPerKwh)}
                    unit="L/kWh"
                    description="Litres of water consumed per unit of IT electricity."
                    explanation="Evaporative cooling consumes water. 0.5 L/kWh means half a litre for every kWh the IT equipment uses during the year."
                  />
                  <KpiCard
                    label="ERF"
                    name="Energy Reuse Factor"
                    value={fmt1.format(result.kpis.erf * 100)}
                    unit="%"
                    description="Source-side waste heat handed to the network, divided by total facility energy."
                    explanation="It answers: how much of the site's energy is sold back as useful heat? The grey bar is the full-recovery potential if the network accepted heat all year."
                    meter={{
                      value: result.kpis.erf,
                      potential: result.kpis.erfPotential,
                      label: 'delivered',
                      potentialLabel: 'potential',
                    }}
                  />
                  <KpiCard
                    label="REF"
                    name="Renewable Energy Factor"
                    value={fmt1.format(result.kpis.ref * 100)}
                    unit="%"
                    description="Renewable electricity divided by total facility energy."
                    explanation="The renewable share of the site's energy once heat-pump electricity is included in the facility total. 60% means most purchased power is renewable."
                    meter={{ value: result.kpis.ref, label: 'renewable' }}
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <section className="card rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[15px] font-semibold text-ink">EU screening</h2>
                        <p className="mt-0.5 text-[12px] text-muted">
                          Simplified threshold checks
                        </p>
                      </div>
                      <span className="rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-muted">
                        Not a certificate
                      </span>
                    </div>
                    <div className="mt-4">
                      <ComplianceRow
                        applied={result.compliance.annualEuReportingRequired}
                        title="Annual EU data-centre reporting"
                        detail={`Installed IT power ${fmtInt.format(
                          input.facility.installedItPowerKw,
                        )} kW · threshold ≥ 500 kW · EU/2023/1791`}
                      />
                      <ComplianceRow
                        applied={result.compliance.wasteHeatFeasibilityRequired}
                        title="Waste-heat recovery feasibility assessment"
                        detail={`Total rated power ${fmtInt.format(
                          input.facility.totalRatedPowerKw,
                        )} kW · threshold > 1 MW · EU/2023/1791`}
                      />
                      <ComplianceRow
                        applied
                        title="EU KPI set covered"
                        detail="PUE · WUE · ERF · REF engineering estimates — screening values, not an official rating."
                      />
                    </div>
                    <p className="mt-4 rounded-lg border border-line bg-raised/60 p-3 text-[11.5px] leading-relaxed text-muted">
                      Delegated Regulation (EU) 2024/1364 defines the first-phase KPI framework.
                      This studio previews those KPIs; it does not certify, verify or submit
                      anything to an EU database.
                    </p>
                  </section>

                  <section className="card rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[15px] font-semibold text-ink">
                          Heat-pump performance
                        </h2>
                        <p className="mt-0.5 text-[12px] text-muted">
                          Temperatures and annual balance
                        </p>
                      </div>
                      {isDirectExchange ? (
                        <span className="rounded-md border border-accent/40 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                          Direct exchange
                        </span>
                      ) : (
                        <span className="rounded-md border border-positive/35 bg-positive/10 px-2 py-0.5 text-[11px] font-medium text-positive">
                          First law checked
                        </span>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl border border-line bg-raised/60 p-3">
                        <div className="flex items-center gap-1">
                          <p className="text-[11.5px] text-muted">Carnot COP</p>
                          <InfoTip label="Carnot COP">
                            The theoretical maximum heating efficiency between the evaporator and
                            condenser temperatures. Real hardware always delivers less.
                          </InfoTip>
                        </div>
                        <p className="mono mt-1 text-[19px] font-medium leading-none text-ink">
                          {carnotCopLabel}
                        </p>
                      </div>
                      <div className="rounded-xl border border-accent/30 bg-accent/[0.05] p-3">
                        <div className="flex items-center gap-1">
                          <p className="text-[11.5px] text-muted">Real COP</p>
                          <InfoTip label="real COP">
                            Useful heat divided by compressor electricity. Approach ΔT shrinks the
                            effective temperature lift, so a larger pinch lowers the COP.
                          </InfoTip>
                        </div>
                        <p className="mono mt-1 text-[19px] font-medium leading-none text-accent">
                          {realCopLabel}
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-raised/60 p-3">
                        <div className="flex items-center gap-1">
                          <p className="text-[11.5px] text-muted">Evap → cond</p>
                          <InfoTip label="exchanger temperatures">
                            With an approach ΔT of {fmt1.format(input.heatPump.approachTempK)} K, the
                            evaporator runs below the source loop and the condenser above the
                            network flow.
                          </InfoTip>
                        </div>
                        <p className="mono mt-1 text-[15px] font-medium leading-none text-ink">
                          {evapTempC === null ? '—' : `${fmt1.format(evapTempC)} → ${fmt1.format(condTempC ?? 0)} °C`}
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-raised/60 p-3">
                        <p className="text-[11.5px] text-muted">Second-law eff.</p>
                        <p className="mono mt-1 text-[19px] font-medium leading-none text-ink">
                          {fmtInt.format(input.heatPump.secondLawEfficiency * 100)}%
                        </p>
                      </div>
                    </div>

                    {isDirectExchange ? (
                      <p className="mt-3 rounded-lg border border-accent/30 bg-accent/[0.06] p-3 text-[11.5px] leading-relaxed text-ink">
                        Direct heat exchange · heat pump bypassed. The source is already warmer than
                        the network after exchanger losses, so Q_out = Q_in, compressor power is
                        zero and COP is not applicable.
                      </p>
                    ) : null}

                    {directCapexWarning ? (
                      <p className="mt-2 rounded-lg border border-warning/45 bg-warning/[0.08] p-3 text-[11.5px] leading-relaxed text-ink">
                        <span className="font-semibold">Note:</span> Direct exchange requires no heat
                        pump; consider lowering CAPEX to heat-exchanger and piping cost only.
                      </p>
                    ) : null}

                    {highLiftWarning ? (
                      <p className="mt-2 rounded-lg border border-warning/45 bg-warning/[0.08] p-3 text-[11.5px] leading-relaxed text-ink">
                        <span className="font-semibold">
                          High temperature lift ({fmt1.format(temperatureLiftK)} K):
                        </span>{' '}
                        single-stage heat pumps lose efficiency; a two-stage or cascade system is
                        typically required.
                      </p>
                    ) : null}

                    <div className="mt-4">
                      <div className="mb-2 flex items-center justify-between text-[11.5px] text-muted">
                        <span>Delivered heat composition</span>
                        <span className="mono text-ink">
                          {fmt1.format(result.firstLaw.deliveredHeatKwh / 1_000)} MWh
                        </span>
                      </div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-[var(--track)]">
                        <div
                          className="h-full bg-positive transition-all duration-300 ease-out"
                          style={{ width: `${sourcePortion * 100}%` }}
                        />
                        <div
                          className="h-full bg-accent transition-all duration-300 ease-out"
                          style={{ width: `${(1 - sourcePortion) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
                        <span>Source heat</span>
                        <span>Compressor electricity</span>
                      </div>
                    </div>

                    <dl className="mt-4 space-y-2 border-t border-line pt-3 text-[12px]">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Source heat used</dt>
                        <dd className="mono text-ink">
                          {fmt1.format(result.firstLaw.sourceHeatKwh / 1_000)} MWh
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Compressor electricity</dt>
                        <dd className="mono text-ink">
                          {fmt1.format(result.firstLaw.compressorKwh / 1_000)} MWh
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Heat delivered</dt>
                        <dd className="mono text-ink">
                          {fmt1.format(result.firstLaw.deliveredHeatKwh / 1_000)} MWh
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="flex items-center gap-1 text-muted">
                          First-law residual
                          <InfoTip label="First law">
                            Energy in equals energy out: source heat plus compressor work equals
                            delivered heat. The tiny residual is floating-point noise, not a fudge
                            factor.
                          </InfoTip>
                        </dt>
                        <dd className="mono text-positive">
                          {result.firstLaw.residualKwh.toExponential(1)} kWh
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                      <div>
                        <p className="text-[11px] text-muted">Capture</p>
                        <p className="mono mt-0.5 text-[12px] text-ink">
                          {fmt1.format(result.offTake.sourceCaptureRate * 100)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted">Demand met</p>
                        <p className="mono mt-0.5 text-[12px] text-ink">
                          {fmt1.format(result.offTake.demandSatisfactionRate * 100)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted">Summer curtailed</p>
                        <p className="mono mt-0.5 text-[12px] text-warning">
                          {fmt1.format(result.offTake.summerCurtailmentKwh / 1_000)} MWh
                        </p>
                      </div>
                    </div>

                    <HeatPumpVisual
                      heatPump={result.heatPump}
                      approachTempK={input.heatPump.approachTempK}
                      secondLawEfficiency={input.heatPump.secondLawEfficiency}
                    />
                  </section>
                </div>

                <section className="card rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-ink">
                        Monthly supply and demand
                      </h2>
                      <p className="mt-0.5 text-[12px] text-muted">
                        Heat off-take against district demand, MWh per month
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11.5px] text-muted">Seasonal ERF</p>
                      <p className="mono mt-1 text-[14px] font-medium text-accent">
                        {fmt1.format(result.kpis.erf * 100)}%{' '}
                        <span className="font-sans text-[11.5px] font-normal text-muted">
                          vs {fmt1.format(result.kpis.erfPotential * 100)}% potential
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <MonthlyChart
                      months={result.offTake.months}
                      heatMultiplier={result.offTake.heatMultiplier}
                      theme={theme}
                    />
                  </div>
                  <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                    Source heat is upgraded by COP / (COP − 1). The summer shutdown caps useful
                    off-take, so actual annual ERF stays below the full-recovery potential.
                  </p>
                </section>

                <div className="grid gap-5 xl:grid-cols-[0.92fr_1.08fr]">
                  <section className="card rounded-2xl p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[15px] font-semibold text-ink">Economics</h2>
                        <p className="mt-0.5 text-[12px] text-muted">
                          Constant prices, 10-year view
                        </p>
                      </div>
                      <span className="rounded-md border border-line px-2 py-0.5 text-[11px] font-medium text-muted">
                        Pre-tax
                      </span>
                    </div>

                    {directCapexWarning ? (
                      <p className="mt-3 rounded-lg border border-warning/45 bg-warning/[0.08] p-3 text-[11.5px] leading-relaxed text-ink">
                        <span className="font-semibold">Note:</span> Direct exchange requires no heat
                        pump; consider lowering CAPEX to heat-exchanger and piping cost only.
                      </p>
                    ) : null}

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-accent/30 bg-accent/[0.05] p-3.5">
                        <div className="flex items-center gap-1">
                          <p className="text-[11.5px] text-muted">Simple payback</p>
                          <InfoTip label="simple payback">
                            How long the net annual cash flow takes to repay the upfront CAPEX.
                            It ignores financing and price escalation, so treat it as a first filter.
                          </InfoTip>
                        </div>
                        <p className="mono mt-1.5 text-[26px] font-semibold leading-none text-accent">
                          {payback(result.economics.simplePaybackYears)}
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted">
                          CAPEX / net annual cash flow
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-raised/60 p-3.5">
                        <div className="flex items-center gap-1">
                          <p className="text-[11.5px] text-muted">10-year NPV</p>
                          <InfoTip label="10-year NPV">
                            The value of ten years of net cash flow after discounting it to today,
                            minus the upfront investment. Positive means the scheme clears the
                            chosen discount rate.
                          </InfoTip>
                        </div>
                        <p
                          className={`mono mt-1.5 text-[23px] font-semibold leading-none ${
                            result.economics.npv10Eur >= 0 ? 'text-positive' : 'text-accent'
                          }`}
                        >
                          {fmtEuroCompact.format(result.economics.npv10Eur)}
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted">
                          {fmt1.format(input.economics.discountRate * 100)}% discount rate
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <Stat
                        label="Heat revenue"
                        value={`${fmtEuroCompact.format(
                          result.economics.annualHeatRevenueEur,
                        )}/yr`}
                        sub={`${fmtInt.format(result.offTake.annualDeliveredKwh / 1_000)} MWh sold`}
                        tone="accent"
                      />
                      <Stat
                        label="Electricity cost"
                        value={`${fmtEuroCompact.format(
                          result.economics.annualElectricityCostEur,
                        )}/yr`}
                        sub={`${fmtInt.format(result.energy.heatPumpElectricityKwh / 1_000)} MWh`}
                      />
                      <Stat
                        label="O&M"
                        value={`${fmtEuroCompact.format(result.economics.annualOpexEur)}/yr`}
                        sub="Fixed annual assumption"
                      />
                      <Stat
                        label="Net cash flow"
                        value={`${fmtEuroCompact.format(
                          result.economics.netAnnualCashFlowEur,
                        )}/yr`}
                        sub="Revenue − power − O&M"
                        tone={
                          result.economics.netAnnualCashFlowEur >= 0 ? 'positive' : 'negative'
                        }
                      />
                    </div>

                    <div className="mt-3 rounded-xl border border-line bg-raised/40 px-3 pt-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[11.5px] text-muted">Cumulative cash flow</p>
                        <p className="text-[11px] text-muted">10 years, undiscounted</p>
                      </div>
                      <CashFlowChart
                        capex={input.economics.capexEur}
                        netAnnualCashFlow={result.economics.netAnnualCashFlowEur}
                        theme={theme}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11.5px] text-muted">
                      <span>
                        Net avoided CO₂:{' '}
                        <span
                          className={`mono ${
                            result.economics.netAvoidedCo2TonnesPerYear >= 0
                              ? 'text-positive'
                              : 'text-accent'
                          }`}
                        >
                          {fmt1.format(result.economics.netAvoidedCo2TonnesPerYear)} t/yr
                        </span>{' '}
                        <span className="text-muted">
                          (gross {fmt1.format(result.economics.grossAvoidedCo2TonnesPerYear)})
                        </span>
                      </span>
                      <span>
                        CAPEX intensity:{' '}
                        <span className="mono text-ink">
                          {result.economics.capexIntensityEurPerKw === null
                            ? 'n/a'
                            : `${fmtEuro.format(
                                result.economics.capexIntensityEurPerKw,
                              )}/kW_th`}
                        </span>
                      </span>
                    </div>
                  </section>

                  <section data-print-hide className="card rounded-2xl p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[15px] font-semibold text-ink">Sensitivity</h2>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {sensitivityMode === 'price'
                            ? 'Heat price vs payback and NPV'
                            : 'Sink temperature vs COP and payback'}
                        </p>
                      </div>
                      <div className="flex rounded-lg border border-line bg-raised p-0.5">
                        {(
                          [
                            ['price', 'Heat price'],
                            ['temperature', 'Sink temp'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSensitivityMode(id)}
                            className={`rounded-md px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                              sensitivityMode === id
                                ? 'bg-surface text-ink shadow-sm'
                                : 'text-muted hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3">
                      {sensitivityMode === 'price' ? (
                        <SensitivityChart
                          mode="price"
                          data={priceSensitivity}
                          currentX={currentPrice}
                          theme={theme}
                        />
                      ) : (
                        <SensitivityChart
                          mode="temperature"
                          data={temperatureSensitivity}
                          currentX={currentSink}
                          theme={theme}
                        />
                      )}
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                      Each point re-runs the full annual model, including monthly off-take and
                      heat-pump electricity. Payback is undefined when net cash flow is zero or
                      negative; the dashed line marks the current input.
                    </p>
                  </section>
                </div>
              </>
            ) : null}

            <section data-print-hide className="card overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => setMethodologyOpen((open) => !open)}
                aria-expanded={methodologyOpen}
                aria-controls="methodology-panel"
                className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-raised/40 sm:p-5"
              >
                <span>
                  <span className="block text-[15px] font-semibold text-ink">
                    Methodology & equations
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted">
                    Boundaries, assumptions and formula reference
                  </span>
                </span>
                <ChevronIcon open={methodologyOpen} />
              </button>
              <div
                id="methodology-panel"
                className={`grid transition-all duration-300 ease-out ${
                  methodologyOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 sm:p-5">
                    <MethodologyBlock title="Energy boundary and KPIs">
                      <Equation>
                        E_facility = max(0, E_base + E_heat-pump − E_avoided-chiller)
                      </Equation>
                      <Equation>PUE = E_facility / E_IT</Equation>
                      <Equation>WUE = V_water [L] / E_IT [kWh]</Equation>
                      <Equation>ERF = Q_recovered / E_facility</Equation>
                      <Equation>REF = E_renewable / E_facility</Equation>
                      <p>
                        Recovered source heat removes chiller load:
                        E_avoided-chiller = Q_recovered / COP_cool. ERF counts source-side waste
                        heat actually delivered, not upgraded output.
                      </p>
                    </MethodologyBlock>

                    <MethodologyBlock title="Heat-pump chain and approach ΔT">
                      <Equation>T_evap = T_source − approach</Equation>
                      <Equation>T_cond = T_sink + approach</Equation>
                      <Equation>COP_Carnot = T_cond_K / (T_cond_K − T_evap_K)</Equation>
                      <Equation>COP_real = ηII × COP_Carnot</Equation>
                      <Equation>W_comp = Q_out / COP</Equation>
                      <Equation>Q_in = Q_out − W_comp</Equation>
                      <Equation>residual = |Q_in + W_comp − Q_out|</Equation>
                      <p>
                        A larger approach lowers the COP. If T_cond ≤ T_evap the plant runs in
                        direct exchange: Q_out = Q_in, W_comp = 0, COP = n/a, residual = 0. Genuine
                        impossibilities (absolute-zero crossing, invalid ηII) still raise an error.
                      </p>
                    </MethodologyBlock>

                    <MethodologyBlock title="Capacity cap and monthly dispatch">
                      <Equation>Q_max = Q_supply × COP / (COP − 1)</Equation>
                      <Equation>Q_delivered = min(Q_demand, Q_max, capacity)</Equation>
                      <Equation>unmet = Q_demand − Q_delivered</Equation>
                      <p>
                        The thermal capacity cap limits the plant independently of source
                        availability. Any unmet demand — from summer shutdown, limited source or the
                        capacity cap — is reported month by month.
                      </p>
                    </MethodologyBlock>

                    <MethodologyBlock title="Economics, CO₂ and limits">
                      <Equation>net electricity = E_comp − E_avoided-chiller</Equation>
                      <Equation>payback = CAPEX / net annual cash flow</Equation>
                      <Equation>NPV₁₀ = −CAPEX + Σ net / (1 + r)^t</Equation>
                      <Equation>
                        CO₂_net = Q_delivered × EF_heat − net electricity × EF_grid
                      </Equation>
                      <p>
                        No escalation, financing, taxes, outages or residual value. Gross avoided CO₂
                        uses only the displaced-heat factor; the net figure subtracts grid emissions
                        from net electricity and can turn negative.
                      </p>
                    </MethodologyBlock>

                    <MethodologyBlock title="EU regulatory context">
                      <p>
                        <span className="font-medium text-ink">EU/2023/1791</span> — energy-efficiency
                        directive context. Installed IT power ≥ 500 kW screens for annual EU
                        data-centre reporting.
                      </p>
                      <p>
                        <span className="font-medium text-ink">EU/2024/1364</span> — first-phase
                        common Union KPI scheme (PUE, WUE, ERF, REF). Total rated power &gt; 1 MW
                        screens for a waste-heat recovery feasibility assessment.
                      </p>
                      <p>
                        Thresholds are simplified screening rules. National implementation and the
                        official delegated acts prevail.
                      </p>
                    </MethodologyBlock>
                  </div>
                </div>
              </div>
            </section>

            <p className="px-1 text-[11.5px] leading-relaxed text-muted">{REPORT_DISCLAIMER}</p>
          </div>
        </section>

        <Faq />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <BrandMark theme={theme} size={22} />
            <span className="text-[14px] font-bold text-ink">CGN</span>
            <span className="text-[12px] text-muted">·</span>
            <span className="text-[12.5px] font-medium text-ink">Çağan Aydınoğlu</span>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <a
              href="mailto:cagandev@icloud.com"
              className="text-[12.5px] font-medium text-accent underline-offset-2 transition-colors hover:underline"
            >
              cagandev@icloud.com
            </a>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <a
              href="https://github.com/caganaydinoglu/erf-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink underline-offset-2 transition-colors hover:text-accent hover:underline"
            >
              <GitHubIcon />
              GitHub
            </a>
            <span className="hidden text-[12px] text-muted sm:inline">
              · ERF-Studio · engineering estimate
            </span>
          </div>
          <p className="text-[11.5px] text-muted">
            Runs locally · no telemetry · © 2026 CGN
          </p>
        </div>
      </footer>
    </div>
  );
}
