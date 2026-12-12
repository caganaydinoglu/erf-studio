import { describe, expect, it } from 'vitest';
import {
  carnotHeatingCop,
  computeHeatPump,
  computeKpis,
  evaluateScenario,
  parseMonthlyProfileCsv,
  realisticHeatingCop,
  type ScenarioInput,
} from './thermo';
import { PRESETS, cloneScenario, getPreset } from './presets';

const baseInput = (): ScenarioInput => cloneScenario(getPreset('colo-2500').input);

describe('heat-pump thermodynamics', () => {
  it('conserves energy explicitly (First Law)', () => {
    const result = computeHeatPump(250_000, 318.15, 343.15, 0.55);
    expect(result.compressorPowerW).toBeGreaterThan(0);
    expect(result.sourceHeatW).toBeGreaterThan(0);
    expect(result.sourceHeatW + result.compressorPowerW).toBeCloseTo(result.qOutW, 9);
    expect(result.firstLawResidualW).toBeLessThan(1e-9);
  });

  it('respects the Carnot ceiling and stays above unity', () => {
    const carnot = carnotHeatingCop(318.15, 343.15);
    const real = realisticHeatingCop(318.15, 343.15, 0.55);
    expect(carnot).toBeGreaterThan(1);
    expect(real).toBeGreaterThan(1);
    expect(real).toBeLessThan(carnot);
    expect(real).toBeCloseTo(0.55 * carnot, 12);
  });

  it('rejects a sink that is not warmer than the source', () => {
    expect(() => carnotHeatingCop(343.15, 343.15)).toThrow(RangeError);
    expect(() => carnotHeatingCop(343.15, 323.15)).toThrow(RangeError);
    expect(() => realisticHeatingCop(318.15, 343.15, 0)).toThrow(RangeError);
    expect(() => realisticHeatingCop(318.15, 343.15, 1.1)).toThrow(RangeError);
  });
});

describe('KPIs', () => {
  it('computes PUE, WUE, ERF and REF with the documented boundaries', () => {
    const kpis = computeKpis({
      itEnergyKwh: 1_000,
      baseFacilityEnergyKwh: 1_400,
      heatPumpElectricityKwh: 100,
      annualWaterLiters: 500_000,
      renewableEnergyKwh: 700,
      recoveredWasteHeatKwh: 300,
      potentialWasteHeatKwh: 500,
    });

    expect(kpis.pue).toBeCloseTo(1.5, 12);
    expect(kpis.pueBase).toBeCloseTo(1.4, 12);
    expect(kpis.wueLitersPerKwh).toBeCloseTo(500, 12);
    expect(kpis.erf).toBeCloseTo(300 / 1_500, 12);
    expect(kpis.erfPotential).toBeCloseTo(500 / 1_500, 12);
    expect(kpis.ref).toBeCloseTo(700 / 1_500, 12);
  });
});

describe('EU threshold flags', () => {
  it('applies >= 500 kW installed IT power for annual reporting', () => {
    const below = baseInput();
    below.facility.installedItPowerKw = 499.9;
    expect(evaluateScenario(below).compliance.annualEuReportingRequired).toBe(false);

    const at = baseInput();
    at.facility.installedItPowerKw = 500;
    expect(evaluateScenario(at).compliance.annualEuReportingRequired).toBe(true);
  });

  it('applies > 1 MW total rated power for the feasibility assessment', () => {
    const at = baseInput();
    at.facility.totalRatedPowerKw = 1_000;
    expect(evaluateScenario(at).compliance.wasteHeatFeasibilityRequired).toBe(false);

    const above = baseInput();
    above.facility.totalRatedPowerKw = 1_000.1;
    expect(evaluateScenario(above).compliance.wasteHeatFeasibilityRequired).toBe(true);
  });
});

describe('12-month seasonal off-take', () => {
  it('limits annual ERF when the district network shuts down in summer', () => {
    const seasonalInput = baseInput();
    seasonalInput.offTake.seasonal = true;
    seasonalInput.offTake.peakDemandKw = 1_800;

    const constantInput = baseInput();
    constantInput.offTake.seasonal = false;
    constantInput.offTake.peakDemandKw = 1_800;

    const seasonal = evaluateScenario(seasonalInput);
    const constant = evaluateScenario(constantInput);

    const summerMonths = seasonal.offTake.months.slice(5, 8);
    expect(summerMonths.every((month) => month.demandKw === 0)).toBe(true);
    expect(summerMonths.every((month) => month.deliveredKw === 0)).toBe(true);
    expect(seasonal.offTake.summerCurtailmentKwh).toBeGreaterThan(0);
    expect(seasonal.offTake.annualSourceUsedKwh).toBeLessThan(
      seasonal.offTake.annualSupplyKwh,
    );
    expect(seasonal.kpis.erf).toBeLessThan(seasonal.kpis.erfPotential);
    expect(seasonal.kpis.erf).toBeLessThan(constant.kpis.erf);
    expect(seasonal.offTake.annualDeliveredKwh).toBeLessThan(
      constant.offTake.annualDeliveredKwh,
    );
  });

  it('keeps the annual First-Law residual numerically zero', () => {
    const result = evaluateScenario(baseInput());
    expect(result.firstLaw.residualKwh).toBeLessThan(1e-6);
    expect(result.firstLaw.sourceHeatKwh + result.firstLaw.compressorKwh).toBeCloseTo(
      result.firstLaw.deliveredHeatKwh,
      6,
    );
  });

  it('honours a custom 12-month CSV profile', () => {
    const csv = [
      'month,supply_kw,demand_kw',
      'Dec,900,1200',
      'Jan,900,1200',
      'Feb,900,1100',
      'Mar,900,1000',
      'Apr,900,800',
      'May,900,600',
      'Jun,0,0',
      'Jul,0,0',
      'Aug,0,0',
      'Sep,900,300',
      'Oct,900,700',
      'Nov,900,1000',
    ].join('\n');

    const profile = parseMonthlyProfileCsv(csv);
    expect(profile).toHaveLength(12);
    expect(profile[0]?.month).toBe('Jan');
    expect(profile[11]?.month).toBe('Dec');

    const input = baseInput();
    input.offTake.customProfile = profile;
    const result = evaluateScenario(input);
    expect(result.offTake.months[5]?.supplyKw).toBe(0);
    expect(result.offTake.annualSupplyKwh).toBeGreaterThan(0);
  });
});

describe('CSV validation', () => {
  it('rejects a profile without 12 rows', () => {
    expect(() =>
      parseMonthlyProfileCsv('month,supply_kw,demand_kw\nJan,100,200'),
    ).toThrow(/exactly 12/);
  });

  it('rejects negative or non-numeric values', () => {
    const rows = Array.from(
      { length: 12 },
      (_, index) => `${index === 0 ? 'Jan' : `M${index}`},100,200`,
    );
    rows[0] = 'Jan,-100,200';
    expect(() =>
      parseMonthlyProfileCsv(['month,supply_kw,demand_kw', ...rows].join('\n')),
    ).toThrow(/invalid supply_kw/);
  });
});

describe('economics', () => {
  it('computes a finite payback and 10-year NPV for a viable scenario', () => {
    const result = evaluateScenario(baseInput());
    expect(result.economics.annualHeatRevenueEur).toBeGreaterThan(0);
    expect(result.economics.annualElectricityCostEur).toBeGreaterThan(0);
    expect(result.economics.simplePaybackYears).not.toBeNull();
    expect(result.economics.simplePaybackYears ?? Infinity).toBeGreaterThan(0);
    expect(Number.isFinite(result.economics.npv10Eur)).toBe(true);
    expect(result.economics.avoidedCo2TonnesPerYear).toBeGreaterThan(0);
  });

  it('returns no payback when there is no heat off-take', () => {
    const input = baseInput();
    input.offTake.peakDemandKw = 0;
    input.offTake.seasonal = false;
    const result = evaluateScenario(input);
    expect(result.offTake.annualDeliveredKwh).toBe(0);
    expect(result.economics.netAnnualCashFlowEur).toBeLessThan(0);
    expect(result.economics.simplePaybackYears).toBeNull();
    expect(result.economics.npv10Eur).toBeLessThan(0);
  });
});

describe('heat-exchanger approach and direct exchange', () => {
  it('lowers the COP when the approach temperature increases', () => {
    const ideal = computeHeatPump(250_000, 318.15, 343.15, 0.55, 0);
    const real = computeHeatPump(250_000, 318.15, 343.15, 0.55, 4);

    expect(ideal.mode).toBe('heat-pump');
    expect(real.mode).toBe('heat-pump');
    expect(ideal.cop).not.toBeNull();
    expect(real.cop).not.toBeNull();
    expect(real.cop as number).toBeLessThan(ideal.cop as number);
    expect(real.tEvapK).toBeCloseTo(314.15, 9);
    expect(real.tCondK).toBeCloseTo(347.15, 9);
  });

  it('bypasses the compressor when the sink is not colder than the source stack', () => {
    // 45 °C source, 30 °C network, 4 K approach: T_cond 307.15 K <= T_evap 314.15 K
    const direct = computeHeatPump(250_000, 318.15, 303.15, 0.55, 4);
    expect(direct.mode).toBe('direct-exchange');
    expect(direct.cop).toBeNull();
    expect(direct.copCarnot).toBeNull();
    expect(direct.compressorPowerW).toBe(0);
    expect(direct.sourceHeatW).toBeCloseTo(direct.qOutW, 9);
    expect(direct.firstLawResidualW).toBe(0);

    const input = baseInput();
    input.heatPump.sourceTempC = 45;
    input.heatPump.sinkTempC = 30;
    input.heatPump.approachTempK = 4;
    const result = evaluateScenario(input);
    expect(result.heatPump.mode).toBe('direct-exchange');
    expect(result.offTake.mode).toBe('direct-exchange');
    expect(result.offTake.annualCompressorKwh).toBe(0);
    expect(result.firstLaw.residualKwh).toBe(0);
    expect(result.firstLaw.sourceHeatKwh).toBeCloseTo(result.firstLaw.deliveredHeatKwh, 6);
    expect(result.economics.annualElectricityCostEur).toBe(0);
  });

  it('still rejects physically impossible inputs', () => {
    expect(() => computeHeatPump(1_000, 5, 20, 0.5, 10)).toThrow(RangeError);
    expect(() => computeHeatPump(1_000, 318.15, 343.15, 0, 4)).toThrow(RangeError);
    expect(() => computeHeatPump(1_000, 318.15, 343.15, 1.2, 4)).toThrow(RangeError);
    expect(() => computeHeatPump(1_000, 318.15, 343.15, 0.5, -2)).toThrow(RangeError);
  });
});

describe('avoided chiller cooling', () => {
  it('reduces facility energy and PUE through the chiller credit', () => {
    const result = evaluateScenario(baseInput());
    const uncorrected =
      result.energy.baseFacilityEnergyKwh + result.energy.heatPumpElectricityKwh;

    expect(result.energy.avoidedCoolingKwh).toBeGreaterThan(0);
    expect(result.energy.avoidedCoolingKwh).toBeCloseTo(
      result.offTake.annualSourceUsedKwh / baseInput().facility.coolingCop,
      6,
    );
    expect(result.energy.facilityEnergyKwh).toBeCloseTo(
      uncorrected - result.energy.avoidedCoolingKwh,
      6,
    );
    expect(result.energy.facilityEnergyKwh).toBeLessThan(uncorrected);
    expect(result.kpis.pue).toBeLessThan(uncorrected / result.energy.itEnergyKwh);
  });

  it('reports both gross and net avoided emissions', () => {
    const result = evaluateScenario(baseInput());
    expect(result.economics.grossAvoidedCo2TonnesPerYear).toBeGreaterThan(0);
    expect(Number.isFinite(result.economics.netAvoidedCo2TonnesPerYear)).toBe(true);
    expect(result.economics.avoidedCo2TonnesPerYear).toBe(
      result.economics.netAvoidedCo2TonnesPerYear,
    );
  });

  it('can turn the net CO2 benefit negative with a low COP and a dirty grid', () => {
    const input = baseInput();
    input.heatPump.sourceTempC = 20;
    input.heatPump.sinkTempC = 95;
    input.heatPump.secondLawEfficiency = 0.3;
    input.heatPump.approachTempK = 6;
    input.economics.gridElectricityCo2KgPerKwh = 0.8;
    input.economics.avoidedCo2KgPerKwhHeat = 0.1;

    const result = evaluateScenario(input);
    expect(result.economics.netAvoidedCo2TonnesPerYear).toBeLessThan(
      result.economics.grossAvoidedCo2TonnesPerYear,
    );
    expect(result.economics.netAvoidedCo2TonnesPerYear).toBeLessThan(0);
  });
});

describe('heat-pump thermal capacity cap', () => {
  it('caps monthly delivery and accounts for the unmet peak', () => {
    const uncapped = baseInput();
    uncapped.heatPump.maxThermalCapacityKw = 10_000;

    const capped = baseInput();
    capped.heatPump.maxThermalCapacityKw = 500;

    const free = evaluateScenario(uncapped);
    const limited = evaluateScenario(capped);

    expect(limited.offTake.capacityLimitedKwh).toBeGreaterThan(0);
    expect(limited.offTake.annualDeliveredKwh).toBeLessThan(free.offTake.annualDeliveredKwh);
    expect(limited.offTake.annualUnmetKwh).toBeGreaterThan(free.offTake.annualUnmetKwh);
    expect(limited.offTake.months.every((month) => month.deliveredKw <= 500 + 1e-9)).toBe(true);
  });
});

describe('published presets', () => {
  it('evaluates all six presets without error and keeps the First-Law residual tiny', () => {
    expect(PRESETS).toHaveLength(6);

    for (const preset of PRESETS) {
      const input = cloneScenario(preset.input);
      const result = evaluateScenario(input);

      expect(Number.isFinite(result.kpis.pue)).toBe(true);
      expect(result.kpis.pue).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(result.economics.netAnnualCashFlowEur)).toBe(true);
      expect(Number.isFinite(result.economics.netAvoidedCo2TonnesPerYear)).toBe(true);
      expect(result.firstLaw.residualKwh).toBeLessThan(1e-6);
    }
  });

  it('demonstrates direct exchange and the high-carbon marginal case', () => {
    const direct = evaluateScenario(cloneScenario(getPreset('direct-liquid-55').input));
    expect(direct.heatPump.mode).toBe('direct-exchange');
    expect(direct.offTake.annualCompressorKwh).toBe(0);

    const marginal = evaluateScenario(cloneScenario(getPreset('high-carbon-marginal').input));
    expect(marginal.heatPump.mode).toBe('heat-pump');
    expect(marginal.economics.netAvoidedCo2TonnesPerYear).toBeLessThan(0);
  });

  it('keeps year-round industrial demand above zero in every month', () => {
    const industrial = evaluateScenario(cloneScenario(getPreset('industrial-greenhouse').input));
    expect(industrial.offTake.months.every((month) => month.demandKw > 0)).toBe(true);
    expect(industrial.kpis.erf).toBeGreaterThan(
      evaluateScenario(cloneScenario(getPreset('colo-2500').input)).kpis.erf,
    );
  });
});
