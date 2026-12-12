import type { ScenarioInput, ScenarioResult } from '../lib/thermo';

interface VerdictProps {
  result: ScenarioResult;
  input: ScenarioInput;
  scenarioName: string;
}

const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const euro = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const euroCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 2,
});

/**
 * Executive verdict: one short, stable answer for an owner or chief engineer.
 * It combines payback, net annual cash flow and net CO2, and explains the
 * reason whenever any of them is unfavourable.
 */
export default function Verdict({ result, input, scenarioName }: VerdictProps) {
  const { economics } = result;
  const payback = economics.simplePaybackYears;
  const cash = economics.netAnnualCashFlowEur;
  const netCo2 = economics.netAvoidedCo2TonnesPerYear;

  const reasons: string[] = [];
  if (cash < 0) {
    reasons.push('annual cash flow is negative');
  }
  if (payback === null) {
    reasons.push('CAPEX is not repaid at current prices');
  }
  if (netCo2 < 0) {
    reasons.push('net CO₂ emissions rise because grid emissions outweigh displaced heat');
  }

  const positive = reasons.length === 0;
  const paybackLabel =
    payback === null
      ? 'never'
      : `${nf1.format(payback)} ${Number(nf1.format(payback)) === 1 ? 'year' : 'years'}`;

  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 ${
        positive
          ? 'border-positive/35 bg-positive/[0.06]'
          : 'border-warning/45 bg-warning/[0.07]'
      }`}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-medium text-muted">Executive verdict</p>
          <h2 className="mt-1 text-[16px] font-semibold text-ink">
            {positive ? 'Viable at current assumptions' : 'Marginal — not yet viable'}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted">{scenarioName}</p>
        </div>
        <span
          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
            positive
              ? 'border-positive bg-positive text-[var(--on-positive)]'
              : 'border-warning bg-warning text-[var(--on-warning)]'
          }`}
        >
          {positive ? 'Proceed to detailed design' : 'Review assumptions'}
        </span>
      </div>

      <p className="mt-2.5 max-w-[92ch] text-[12.5px] leading-relaxed text-ink">
        Simple payback is <strong className="font-semibold">{paybackLabel}</strong> with{' '}
        <strong className="font-semibold">{euroCompact.format(cash)}</strong> net annual cash
        flow, and net avoided CO₂ is{' '}
        <strong className="font-semibold">
          {nf1.format(netCo2)} t CO₂e/year
        </strong>{' '}
        (gross {nf1.format(economics.grossAvoidedCo2TonnesPerYear)} t).{' '}
        {positive
          ? `The scheme clears its ${nf0.format(input.economics.discountRate * 100)}% hurdle and lowers emissions.`
          : `This fails one or more tests because ${reasons.join('; ')}.`}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2.5 border-t border-line pt-3">
        <div>
          <p className="text-[11px] text-muted">Payback</p>
          <p className="mono mt-0.5 text-[13px] font-medium text-ink">{paybackLabel}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted">Net cash flow</p>
          <p
            className={`mono mt-0.5 text-[13px] font-medium ${
              cash >= 0 ? 'text-ink' : 'text-accent'
            }`}
          >
            {euro.format(cash)}/yr
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted">Net CO₂</p>
          <p
            className={`mono mt-0.5 text-[13px] font-medium ${
              netCo2 >= 0 ? 'text-positive' : 'text-accent'
            }`}
          >
            {nf1.format(netCo2)} t/yr
          </p>
        </div>
      </div>
    </section>
  );
}
