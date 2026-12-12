/**
 * ERF-Studio engineering core.
 *
 * Internal calculation units are SI: watts (W), joules (J), kelvin (K),
 * kilograms (kg) and litres (L). The public scenario types use the units
 * normally found in data-centre engineering files (kW, kWh, degC, m3) and
 * are converted exactly once at the engine boundary.
 *
 * This module is intentionally pure and framework-free so it can be tested
 * and reused without a browser.
 */

export const KELVIN_OFFSET = 273.15;
export const SECONDS_PER_HOUR = 3_600;
export const HOURS_PER_YEAR = 8_760;
export const JOULES_PER_KWH = 3_600_000;
export const LITRES_PER_M3 = 1_000;

/** Default heat-exchanger approach (pinch) temperature, K. */
export const DEFAULT_APPROACH_TEMP_K = 4;

/** Non-leap-year month lengths in hours. Sum = 8760 h. */
export const HOURS_PER_MONTH = [
  744, 672, 744, 720, 744, 720, 744, 744, 720, 744, 720, 744,
] as const;

export const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type MonthLabel = (typeof MONTH_LABELS)[number];

/**
 * Normalised district-heating demand shape. June-August are set to zero to
 * represent the summer network shutdown / no-off-take period. The profile is
 * intentionally simple so that the summer effect remains visible.
 */
export const SEASONAL_DEMAND_FACTORS = [
  1, 0.94, 0.82, 0.58, 0.3, 0, 0, 0, 0.18, 0.52, 0.84, 1,
] as const;

export const EU_REPORTING_THRESHOLD_KW = 500;
export const WASTE_HEAT_FEASIBILITY_THRESHOLD_KW = 1_000;

/** Operating mode chosen by the temperature stack-up. */
export type HeatPumpMode = 'heat-pump' | 'direct-exchange';

export interface MonthlyProfilePoint {
  month: string;
  /** Monthly average available waste-heat source load, kW. */
  supplyKw: number;
  /** Monthly average useful district-heating demand, kW. */
  demandKw: number;
}

export interface FacilityConfig {
  /** Installed IT power, kW. Drives the >= 500 kW annual reporting flag. */
  installedItPowerKw: number;
  /** Total rated facility power, kW. Drives the > 1 MW feasibility flag. */
  totalRatedPowerKw: number;
  /** Average IT load as a fraction of installed IT power, 0..1. */
  itLoadFactor: number;
  /** Chiller / cooling-system COP used for the base facility PUE. */
  coolingCop: number;
  /** Fans, pumps, lighting and other non-cooling overhead as a fraction of IT power. */
  coolingOverheadFraction: number;
  /** Annual water consumption, m3/year. */
  annualWaterM3: number;
  /** Renewable share of base facility electricity, 0..1. */
  renewableShare: number;
  /** Share of IT heat that can be captured as a usable source, 0..1. */
  heatCaptureFraction: number;
}

export interface HeatPumpConfig {
  /** Waste-heat source temperature at the loop, degC. */
  sourceTempC: number;
  /** District-heating flow temperature at the loop, degC. */
  sinkTempC: number;
  /** Second-law efficiency (exergy efficiency) of the heat pump, 0..1. */
  secondLawEfficiency: number;
  /**
   * Heat-exchanger approach (pinch) temperature per side, K. The evaporator
   * runs at T_source - approach and the condenser at T_sink + approach.
   */
  approachTempK: number;
  /**
   * Maximum useful thermal output of the heat-pump plant, kW. Limits the
   * monthly delivered heat independently of the source availability.
   */
  maxThermalCapacityKw: number;
}

export interface OffTakeConfig {
  /** Design/peak district-heating demand, kW. Ignored when customProfile is set. */
  peakDemandKw: number;
  /** Apply the built-in seasonal demand shape with a summer shutdown. */
  seasonal: boolean;
  /** Optional user-supplied 12-month profile; overrides the built-in shape. */
  customProfile: MonthlyProfilePoint[] | null;
}

export interface EconomicsConfig {
  electricityPriceEurPerKwh: number;
  heatPriceEurPerKwh: number;
  capexEur: number;
  annualOpexEur: number;
  /** Nominal discount rate for the 10-year NPV, 0..1 (e.g. 0.07). */
  discountRate: number;
  /** Avoided CO2 from displaced heat, kg CO2e per kWh of delivered heat. */
  avoidedCo2KgPerKwhHeat: number;
  /** Grid electricity emission factor, kg CO2e per kWh. */
  gridElectricityCo2KgPerKwh: number;
}

export interface ScenarioInput {
  facility: FacilityConfig;
  heatPump: HeatPumpConfig;
  offTake: OffTakeConfig;
  economics: EconomicsConfig;
}

export interface ComplianceFlags {
  /** EU/2023/1791: annual reporting for installed IT power >= 500 kW. */
  annualEuReportingRequired: boolean;
  /** Waste-heat recovery feasibility assessment for total rated power > 1 MW. */
  wasteHeatFeasibilityRequired: boolean;
}

export interface KpiResult {
  pue: number;
  pueBase: number;
  /** Water Usage Effectiveness, litres per IT kWh. */
  wueLitersPerKwh: number;
  /** Energy Reuse Factor using recovered source-side waste heat. */
  erf: number;
  /** Counterfactual ERF if every unit of available waste heat were off-taken. */
  erfPotential: number;
  /** Renewable Energy Factor. */
  ref: number;
}

export interface HeatPumpPerformance {
  mode: HeatPumpMode;
  tSourceK: number;
  tSinkK: number;
  /** Evaporator temperature: T_source - approach. */
  tEvapK: number;
  /** Condenser temperature: T_sink + approach. */
  tCondK: number;
  /** Carnot COP at the evaporator/condenser temperatures, null for direct exchange. */
  copCarnot: number | null;
  /** Realistic COP, null for direct exchange (no compressor). */
  cop: number | null;
  /** Reference useful heat output used for the balance, W. */
  qOutW: number;
  compressorPowerW: number;
  sourceHeatW: number;
  /** |Q_in + W_comp - Q_out|, W. Should be numerically zero. */
  firstLawResidualW: number;
  /** Reference output in kW, shown in the UI. */
  referenceQOutKw: number;
  /** True when the reference was forced to 1 kW because there was no off-take. */
  isReferenceOnly: boolean;
}

export interface MonthlyOffTakeResult {
  month: string;
  hours: number;
  supplyKw: number;
  demandKw: number;
  deliveredKw: number;
  sourceUsedKw: number;
  compressorKw: number;
  curtailedSupplyKw: number;
  unmetDemandKw: number;
  supplyKwh: number;
  demandKwh: number;
  deliveredKwh: number;
  sourceUsedKwh: number;
  compressorKwh: number;
  curtailedKwh: number;
  unmetKwh: number;
}

export interface OffTakeSummary {
  mode: HeatPumpMode;
  months: MonthlyOffTakeResult[];
  annualSupplyKwh: number;
  annualDemandKwh: number;
  annualDeliveredKwh: number;
  annualSourceUsedKwh: number;
  annualCompressorKwh: number;
  annualCurtailedKwh: number;
  annualUnmetKwh: number;
  /** Source heat actually used divided by available source heat, 0..1. */
  sourceCaptureRate: number;
  /** Useful heat delivered divided by useful demand, 0..1. */
  demandSatisfactionRate: number;
  /** Curtailment during June-August, kWh. */
  summerCurtailmentKwh: number;
  peakDeliveredKw: number;
  /** Useful heat per unit of source heat (COP / (COP - 1), or 1 for direct). */
  heatMultiplier: number;
  /** Thermal capacity actually reached, kW (0 when not binding). */
  capacityLimitedKw: number;
  /** Annual heat not delivered because of the thermal capacity cap, kWh. */
  capacityLimitedKwh: number;
}

export interface EconomicsResult {
  /** Gross heat-pump electricity cost (compressor only). */
  annualElectricityCostEur: number;
  /** Credit for chiller load removed by waste-heat recovery. */
  annualCoolingCreditEur: number;
  /** Net electricity cost: compressor cost minus chiller credit. */
  netElectricityCostEur: number;
  annualHeatRevenueEur: number;
  annualOpexEur: number;
  netAnnualCashFlowEur: number;
  simplePaybackYears: number | null;
  npv10Eur: number;
  /** Gross avoided CO2 from displaced heat, t CO2e/year. */
  grossAvoidedCo2TonnesPerYear: number;
  /** Net avoided CO2 after grid emissions from net electricity, t CO2e/year. */
  netAvoidedCo2TonnesPerYear: number;
  /** Convenience alias of netAvoidedCo2TonnesPerYear. */
  avoidedCo2TonnesPerYear: number;
  peakDeliveredThermalKw: number;
  capexIntensityEurPerKw: number | null;
}

export interface EnergyBalance {
  itEnergyKwh: number;
  baseFacilityEnergyKwh: number;
  heatPumpElectricityKwh: number;
  /** Chiller electricity avoided by recovering source heat, kWh. */
  avoidedCoolingKwh: number;
  /** Net electricity added to the facility boundary, kWh. */
  netElectricityKwh: number;
  facilityEnergyKwh: number;
  renewableEnergyKwh: number;
  annualWaterLiters: number;
}

export interface ScenarioResult {
  compliance: ComplianceFlags;
  kpis: KpiResult;
  energy: EnergyBalance;
  heatPump: HeatPumpPerformance;
  offTake: OffTakeSummary;
  economics: EconomicsResult;
  /** Annual heat balance, kWh. */
  firstLaw: {
    deliveredHeatKwh: number;
    sourceHeatKwh: number;
    compressorKwh: number;
    residualKwh: number;
  };
}

function assertFiniteNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite, non-negative number.`);
  }
}

function assertFinitePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite, positive number.`);
  }
}

function assertFraction(name: string, value: number, allowZero = true): void {
  const lowerOk = allowZero ? value >= 0 : value > 0;
  if (!Number.isFinite(value) || !lowerOk || value > 1) {
    throw new RangeError(`${name} must be in the range ${allowZero ? '[0, 1]' : '(0, 1]'}.`);
  }
}

/**
 * Carnot heating COP between two absolute temperatures.
 * COP_Carnot = T_hot / (T_hot - T_cold).
 *
 * This is the strict thermodynamic helper: it throws when the hot side is not
 * warmer than the cold side. Facility-level callers use computeHeatPump, which
 * falls back to direct heat exchange instead of throwing.
 */
export function carnotHeatingCop(tColdK: number, tHotK: number): number {
  assertFinitePositive('tColdK', tColdK);
  assertFinitePositive('tHotK', tHotK);
  if (tHotK <= tColdK) {
    throw new RangeError('Hot-side temperature must be greater than cold-side temperature.');
  }
  return tHotK / (tHotK - tColdK);
}

/** Realistic heating COP = eta_II * COP_Carnot. */
export function realisticHeatingCop(
  tColdK: number,
  tHotK: number,
  secondLawEfficiency: number,
): number {
  assertFraction('secondLawEfficiency', secondLawEfficiency, false);
  return secondLawEfficiency * carnotHeatingCop(tColdK, tHotK);
}

/**
 * Heat-pump energy balance at a reference heat output with an explicit
 * exchanger approach (pinch) temperature.
 *
 * The evaporator sits `approachTempK` below the source loop and the condenser
 * `approachTempK` above the sink loop:
 *   T_evap = T_source - approach
 *   T_cond = T_sink + approach
 *
 * If T_cond <= T_evap the source already arrives hot enough for the network:
 * the heat pump is bypassed (direct exchange), so Q_out = Q_in, W_comp = 0,
 * the COP is undefined (null) and the First-Law residual is exactly zero.
 * Only genuine physical impossibilities (absolute-zero crossing, invalid
 * second-law efficiency) throw.
 */
export function computeHeatPump(
  qOutW: number,
  tSourceK: number,
  tSinkK: number,
  secondLawEfficiency: number,
  approachTempK: number = DEFAULT_APPROACH_TEMP_K,
): HeatPumpPerformance {
  assertFinitePositive('qOutW', qOutW);
  assertFinitePositive('tSourceK', tSourceK);
  assertFinitePositive('tSinkK', tSinkK);
  assertFiniteNonNegative('approachTempK', approachTempK);
  // The second-law efficiency is validated even in direct-exchange mode, so a
  // malformed input never slips through silently.
  assertFraction('secondLawEfficiency', secondLawEfficiency, false);

  const tEvapK = tSourceK - approachTempK;
  const tCondK = tSinkK + approachTempK;

  if (tEvapK <= 0 || tCondK <= 0) {
    throw new RangeError(
      'Exchanger temperatures reach absolute zero; the temperature inputs are not physical.',
    );
  }

  if (tCondK <= tEvapK) {
    return {
      mode: 'direct-exchange',
      tSourceK,
      tSinkK,
      tEvapK,
      tCondK,
      copCarnot: null,
      cop: null,
      qOutW,
      compressorPowerW: 0,
      sourceHeatW: qOutW,
      firstLawResidualW: 0,
      referenceQOutKw: qOutW / 1_000,
      isReferenceOnly: false,
    };
  }

  const copCarnot = carnotHeatingCop(tEvapK, tCondK);
  const cop = secondLawEfficiency * copCarnot;
  const compressorPowerW = qOutW / cop;
  const sourceHeatW = qOutW - compressorPowerW;
  const firstLawResidualW = Math.abs(sourceHeatW + compressorPowerW - qOutW);

  return {
    mode: 'heat-pump',
    tSourceK,
    tSinkK,
    tEvapK,
    tCondK,
    copCarnot,
    cop,
    qOutW,
    compressorPowerW,
    sourceHeatW,
    firstLawResidualW,
    referenceQOutKw: qOutW / 1_000,
    isReferenceOnly: false,
  };
}

/**
 * Facility KPIs. The facility boundary is:
 *   E_facility = max(0, E_base + E_heat-pump - E_avoided-chiller)
 * where the recovered source heat removes part of the chiller load. Including
 * the heat-pump electricity is the conservative interpretation for PUE and ERF.
 * WUE uses IT energy as its denominator, as specified by the EU KPI definition.
 */
export function computeKpis(input: {
  itEnergyKwh: number;
  baseFacilityEnergyKwh: number;
  heatPumpElectricityKwh: number;
  annualWaterLiters: number;
  renewableEnergyKwh: number;
  recoveredWasteHeatKwh: number;
  potentialWasteHeatKwh: number;
  /** Chiller electricity avoided by the recovered heat, kWh. Defaults to 0. */
  avoidedCoolingKwh?: number;
}): KpiResult {
  assertFinitePositive('itEnergyKwh', input.itEnergyKwh);
  assertFiniteNonNegative('baseFacilityEnergyKwh', input.baseFacilityEnergyKwh);
  assertFiniteNonNegative('heatPumpElectricityKwh', input.heatPumpElectricityKwh);
  assertFiniteNonNegative('annualWaterLiters', input.annualWaterLiters);
  assertFiniteNonNegative('renewableEnergyKwh', input.renewableEnergyKwh);
  assertFiniteNonNegative('recoveredWasteHeatKwh', input.recoveredWasteHeatKwh);
  assertFiniteNonNegative('potentialWasteHeatKwh', input.potentialWasteHeatKwh);
  const avoidedCoolingKwh = input.avoidedCoolingKwh ?? 0;
  assertFiniteNonNegative('avoidedCoolingKwh', avoidedCoolingKwh);

  const facilityEnergyKwh = Math.max(
    0,
    input.baseFacilityEnergyKwh + input.heatPumpElectricityKwh - avoidedCoolingKwh,
  );
  if (facilityEnergyKwh <= 0) {
    throw new RangeError('Total facility energy must be positive.');
  }

  return {
    pue: facilityEnergyKwh / input.itEnergyKwh,
    pueBase: input.baseFacilityEnergyKwh / input.itEnergyKwh,
    wueLitersPerKwh: input.annualWaterLiters / input.itEnergyKwh,
    erf: input.recoveredWasteHeatKwh / facilityEnergyKwh,
    erfPotential: input.potentialWasteHeatKwh / facilityEnergyKwh,
    ref: input.renewableEnergyKwh / facilityEnergyKwh,
  };
}

function validateProfile(profile: MonthlyProfilePoint[]): void {
  if (profile.length !== 12) {
    throw new RangeError('A monthly profile must contain exactly 12 rows (Jan-Dec).');
  }
  for (const point of profile) {
    assertFiniteNonNegative(`supply for ${point.month}`, point.supplyKw);
    assertFiniteNonNegative(`demand for ${point.month}`, point.demandKw);
  }
}

/**
 * Build the default 12-month supply/demand profile. Supply is a constant
 * average recoverable IT heat load; demand follows the seasonal district
 * heating shape with a June-August shutdown. A custom profile bypasses this.
 */
export function buildMonthlyProfile(config: {
  installedItPowerKw: number;
  itLoadFactor: number;
  heatCaptureFraction: number;
  peakDemandKw: number;
  seasonal: boolean;
  customProfile: MonthlyProfilePoint[] | null;
}): MonthlyProfilePoint[] {
  assertFiniteNonNegative('installedItPowerKw', config.installedItPowerKw);
  assertFraction('itLoadFactor', config.itLoadFactor);
  assertFraction('heatCaptureFraction', config.heatCaptureFraction);
  assertFiniteNonNegative('peakDemandKw', config.peakDemandKw);

  if (config.customProfile) {
    validateProfile(config.customProfile);
    return config.customProfile.map((point) => ({
      month: point.month,
      supplyKw: point.supplyKw,
      demandKw: point.demandKw,
    }));
  }

  const averageItPowerKw = config.installedItPowerKw * config.itLoadFactor;
  const supplyKw = averageItPowerKw * config.heatCaptureFraction;

  return MONTH_LABELS.map((month, index) => ({
    month,
    supplyKw,
    demandKw:
      config.peakDemandKw * (config.seasonal ? (SEASONAL_DEMAND_FACTORS[index] ?? 0) : 1),
  }));
}

export interface OffTakeOptions {
  /**
   * Useful heat per unit of source heat. Defaults to COP / (COP - 1) for a
   * heat pump and 1 for direct exchange.
   */
  heatMultiplier?: number;
  /** Maximum useful thermal output, kW. Infinity applies no cap. */
  maxThermalCapacityKw?: number;
  /** Bypass the compressor entirely. */
  directExchange?: boolean;
}

/**
 * Simulate 12 months of heat off-take.
 *
 *   Q_max,m      = Q_supply,m * heatMultiplier
 *   Q_delivered,m = min(Q_demand,m, Q_max,m, capacity)
 *   Q_source,m   = Q_delivered,m / heatMultiplier      (compressor mode)
 *                = Q_delivered,m                        (direct exchange)
 *   E_comp,m     = Q_delivered,m / COP                  (compressor mode, else 0)
 *
 * Unused source heat is curtailed; demand above the delivered heat is unmet,
 * whether the shortfall comes from supply, summer shutdown or the capacity cap.
 */
export function simulateOffTake(
  profile: MonthlyProfilePoint[],
  cop: number | null,
  options: OffTakeOptions = {},
): OffTakeSummary {
  validateProfile(profile);
  const directExchange = options.directExchange ?? cop === null;

  if (!directExchange && (cop === null || !Number.isFinite(cop) || cop <= 1)) {
    throw new RangeError('Heat-pump COP must be greater than 1 for heating.');
  }

  const heatMultiplier = directExchange
    ? 1
    : (options.heatMultiplier ?? (cop as number) / ((cop as number) - 1));
  if (!Number.isFinite(heatMultiplier) || heatMultiplier < 1) {
    throw new RangeError('Heat multiplier must be a finite value >= 1.');
  }

  const capacityKw =
    options.maxThermalCapacityKw === undefined ||
    !Number.isFinite(options.maxThermalCapacityKw)
      ? Number.POSITIVE_INFINITY
      : Math.max(0, options.maxThermalCapacityKw);

  let annualSupplyKwh = 0;
  let annualDemandKwh = 0;
  let annualDeliveredKwh = 0;
  let annualSourceUsedKwh = 0;
  let annualCompressorKwh = 0;
  let annualCurtailedKwh = 0;
  let annualUnmetKwh = 0;
  let summerCurtailmentKwh = 0;
  let peakDeliveredKw = 0;
  let capacityLimitedKw = 0;
  let capacityLimitedKwh = 0;

  const months: MonthlyOffTakeResult[] = profile.map((point, index) => {
    const hours = HOURS_PER_MONTH[index] ?? 0;
    const maxDeliveredFromSupplyKw = point.supplyKw * heatMultiplier;
    const deliveredKw = Math.min(point.demandKw, maxDeliveredFromSupplyKw, capacityKw);
    const sourceUsedKw = directExchange ? deliveredKw : deliveredKw / heatMultiplier;
    const compressorKw = directExchange ? 0 : deliveredKw / (cop as number);
    const curtailedSupplyKw = Math.max(0, point.supplyKw - sourceUsedKw);
    const unmetDemandKw = Math.max(0, point.demandKw - deliveredKw);

    const supplyKwh = point.supplyKw * hours;
    const demandKwh = point.demandKw * hours;
    const deliveredKwh = deliveredKw * hours;
    const sourceUsedKwh = sourceUsedKw * hours;
    const compressorKwh = compressorKw * hours;
    const curtailedKwh = curtailedSupplyKw * hours;
    const unmetKwh = unmetDemandKw * hours;

    annualSupplyKwh += supplyKwh;
    annualDemandKwh += demandKwh;
    annualDeliveredKwh += deliveredKwh;
    annualSourceUsedKwh += sourceUsedKwh;
    annualCompressorKwh += compressorKwh;
    annualCurtailedKwh += curtailedKwh;
    annualUnmetKwh += unmetKwh;
    if (index >= 5 && index <= 7) {
      summerCurtailmentKwh += curtailedKwh;
    }
    peakDeliveredKw = Math.max(peakDeliveredKw, deliveredKw);

    // Isolate the capacity shortfall from supply/demand shortfalls so the UI
    // can explain why a peak month is not fully served.
    if (Number.isFinite(capacityKw)) {
      const uncappedDeliveredKw = Math.min(point.demandKw, maxDeliveredFromSupplyKw);
      const capacityShortfallKw = Math.max(0, uncappedDeliveredKw - deliveredKw);
      if (capacityShortfallKw > 0) {
        capacityLimitedKw = Math.max(capacityLimitedKw, capacityShortfallKw);
        capacityLimitedKwh += capacityShortfallKw * hours;
      }
    }

    return {
      month: point.month,
      hours,
      supplyKw: point.supplyKw,
      demandKw: point.demandKw,
      deliveredKw,
      sourceUsedKw,
      compressorKw,
      curtailedSupplyKw,
      unmetDemandKw,
      supplyKwh,
      demandKwh,
      deliveredKwh,
      sourceUsedKwh,
      compressorKwh,
      curtailedKwh,
      unmetKwh,
    };
  });

  return {
    mode: directExchange ? 'direct-exchange' : 'heat-pump',
    months,
    annualSupplyKwh,
    annualDemandKwh,
    annualDeliveredKwh,
    annualSourceUsedKwh,
    annualCompressorKwh,
    annualCurtailedKwh,
    annualUnmetKwh,
    sourceCaptureRate: annualSupplyKwh > 0 ? annualSourceUsedKwh / annualSupplyKwh : 0,
    demandSatisfactionRate: annualDemandKwh > 0 ? annualDeliveredKwh / annualDemandKwh : 0,
    summerCurtailmentKwh,
    peakDeliveredKw,
    heatMultiplier,
    capacityLimitedKw,
    capacityLimitedKwh,
  };
}

function calculateEconomics(input: {
  deliveredKwh: number;
  compressorKwh: number;
  avoidedCoolingKwh: number;
  peakDeliveredKw: number;
  config: EconomicsConfig;
}): EconomicsResult {
  assertFiniteNonNegative('deliveredKwh', input.deliveredKwh);
  assertFiniteNonNegative('compressorKwh', input.compressorKwh);
  assertFiniteNonNegative('avoidedCoolingKwh', input.avoidedCoolingKwh);
  assertFiniteNonNegative('electricityPriceEurPerKwh', input.config.electricityPriceEurPerKwh);
  assertFiniteNonNegative('heatPriceEurPerKwh', input.config.heatPriceEurPerKwh);
  assertFiniteNonNegative('capexEur', input.config.capexEur);
  assertFiniteNonNegative('annualOpexEur', input.config.annualOpexEur);
  assertFiniteNonNegative('avoidedCo2KgPerKwhHeat', input.config.avoidedCo2KgPerKwhHeat);
  assertFiniteNonNegative(
    'gridElectricityCo2KgPerKwh',
    input.config.gridElectricityCo2KgPerKwh,
  );
  if (!Number.isFinite(input.config.discountRate) || input.config.discountRate <= -1) {
    throw new RangeError('discountRate must be greater than -1.');
  }

  const annualElectricityCostEur =
    input.compressorKwh * input.config.electricityPriceEurPerKwh;
  const annualCoolingCreditEur =
    input.avoidedCoolingKwh * input.config.electricityPriceEurPerKwh;
  const netElectricityCostEur = annualElectricityCostEur - annualCoolingCreditEur;
  const annualHeatRevenueEur = input.deliveredKwh * input.config.heatPriceEurPerKwh;
  const netAnnualCashFlowEur =
    annualHeatRevenueEur - netElectricityCostEur - input.config.annualOpexEur;
  const simplePaybackYears =
    netAnnualCashFlowEur > 0 ? input.config.capexEur / netAnnualCashFlowEur : null;

  let npv10Eur = -input.config.capexEur;
  for (let year = 1; year <= 10; year += 1) {
    npv10Eur += netAnnualCashFlowEur / (1 + input.config.discountRate) ** year;
  }

  const grossAvoidedCo2TonnesPerYear =
    (input.deliveredKwh * input.config.avoidedCo2KgPerKwhHeat) / 1_000;
  const netElectricityKwh = input.compressorKwh - input.avoidedCoolingKwh;
  const netAvoidedCo2TonnesPerYear =
    (input.deliveredKwh * input.config.avoidedCo2KgPerKwhHeat -
      netElectricityKwh * input.config.gridElectricityCo2KgPerKwh) /
    1_000;

  return {
    annualElectricityCostEur,
    annualCoolingCreditEur,
    netElectricityCostEur,
    annualHeatRevenueEur,
    annualOpexEur: input.config.annualOpexEur,
    netAnnualCashFlowEur,
    simplePaybackYears,
    npv10Eur,
    grossAvoidedCo2TonnesPerYear,
    netAvoidedCo2TonnesPerYear,
    avoidedCo2TonnesPerYear: netAvoidedCo2TonnesPerYear,
    peakDeliveredThermalKw: input.peakDeliveredKw,
    capexIntensityEurPerKw:
      input.peakDeliveredKw > 0 ? input.config.capexEur / input.peakDeliveredKw : null,
  };
}

/** Evaluate a complete scenario. This is the single entry point used by the UI. */
export function evaluateScenario(input: ScenarioInput): ScenarioResult {
  const { facility, heatPump, offTake, economics } = input;

  assertFiniteNonNegative('installedItPowerKw', facility.installedItPowerKw);
  assertFiniteNonNegative('totalRatedPowerKw', facility.totalRatedPowerKw);
  assertFraction('itLoadFactor', facility.itLoadFactor);
  assertFinitePositive('coolingCop', facility.coolingCop);
  assertFiniteNonNegative('coolingOverheadFraction', facility.coolingOverheadFraction);
  assertFiniteNonNegative('annualWaterM3', facility.annualWaterM3);
  assertFraction('renewableShare', facility.renewableShare);
  assertFraction('heatCaptureFraction', facility.heatCaptureFraction);
  assertFiniteNonNegative('peakDemandKw', offTake.peakDemandKw);

  const approachTempK = heatPump.approachTempK ?? DEFAULT_APPROACH_TEMP_K;
  assertFiniteNonNegative('approachTempK', approachTempK);

  const maxThermalCapacityKw =
    heatPump.maxThermalCapacityKw === undefined
      ? Number.POSITIVE_INFINITY
      : heatPump.maxThermalCapacityKw;
  if (Number.isFinite(maxThermalCapacityKw)) {
    assertFiniteNonNegative('maxThermalCapacityKw', maxThermalCapacityKw);
  }

  const tSourceK = heatPump.sourceTempC + KELVIN_OFFSET;
  const tSinkK = heatPump.sinkTempC + KELVIN_OFFSET;

  const probe = computeHeatPump(
    1_000,
    tSourceK,
    tSinkK,
    heatPump.secondLawEfficiency,
    approachTempK,
  );

  const directExchange = probe.mode === 'direct-exchange';

  const profile = buildMonthlyProfile({
    installedItPowerKw: facility.installedItPowerKw,
    itLoadFactor: facility.itLoadFactor,
    heatCaptureFraction: facility.heatCaptureFraction,
    peakDemandKw: offTake.peakDemandKw,
    seasonal: offTake.seasonal,
    customProfile: offTake.customProfile,
  });

  const offTakeResult = simulateOffTake(profile, probe.cop, {
    directExchange,
    maxThermalCapacityKw,
  });

  const averageItPowerKw = facility.installedItPowerKw * facility.itLoadFactor;
  const itEnergyKwh = averageItPowerKw * HOURS_PER_YEAR;
  const pueBase = 1 + 1 / facility.coolingCop + facility.coolingOverheadFraction;
  const baseFacilityEnergyKwh = itEnergyKwh * pueBase;

  // Every kWh of recovered source heat is a kWh the chiller no longer rejects,
  // so the chiller electricity saving is Q_in / COP_cool.
  const avoidedCoolingKwh = offTakeResult.annualSourceUsedKwh / facility.coolingCop;
  const netElectricityKwh = offTakeResult.annualCompressorKwh - avoidedCoolingKwh;
  const facilityEnergyKwh = Math.max(
    0,
    baseFacilityEnergyKwh + offTakeResult.annualCompressorKwh - avoidedCoolingKwh,
  );
  const renewableEnergyKwh = facility.renewableShare * baseFacilityEnergyKwh;
  const annualWaterLiters = facility.annualWaterM3 * LITRES_PER_M3;

  const kpis = computeKpis({
    itEnergyKwh,
    baseFacilityEnergyKwh,
    heatPumpElectricityKwh: offTakeResult.annualCompressorKwh,
    annualWaterLiters,
    renewableEnergyKwh,
    recoveredWasteHeatKwh: offTakeResult.annualSourceUsedKwh,
    potentialWasteHeatKwh: offTakeResult.annualSupplyKwh,
    avoidedCoolingKwh,
  });

  const referenceDeliveredKw = offTakeResult.peakDeliveredKw;
  const heatPumpPerformance =
    referenceDeliveredKw > 0
      ? computeHeatPump(
          referenceDeliveredKw * 1_000,
          tSourceK,
          tSinkK,
          heatPump.secondLawEfficiency,
          approachTempK,
        )
      : {
          ...probe,
          qOutW: 0,
          compressorPowerW: 0,
          sourceHeatW: 0,
          referenceQOutKw: 0,
          isReferenceOnly: true,
        };

  const economicsResult = calculateEconomics({
    deliveredKwh: offTakeResult.annualDeliveredKwh,
    compressorKwh: offTakeResult.annualCompressorKwh,
    avoidedCoolingKwh,
    peakDeliveredKw: offTakeResult.peakDeliveredKw,
    config: economics,
  });

  return {
    compliance: {
      annualEuReportingRequired: facility.installedItPowerKw >= EU_REPORTING_THRESHOLD_KW,
      wasteHeatFeasibilityRequired:
        facility.totalRatedPowerKw > WASTE_HEAT_FEASIBILITY_THRESHOLD_KW,
    },
    kpis,
    energy: {
      itEnergyKwh,
      baseFacilityEnergyKwh,
      heatPumpElectricityKwh: offTakeResult.annualCompressorKwh,
      avoidedCoolingKwh,
      netElectricityKwh,
      facilityEnergyKwh,
      renewableEnergyKwh,
      annualWaterLiters,
    },
    heatPump: heatPumpPerformance,
    offTake: offTakeResult,
    economics: economicsResult,
    firstLaw: {
      deliveredHeatKwh: offTakeResult.annualDeliveredKwh,
      sourceHeatKwh: offTakeResult.annualSourceUsedKwh,
      compressorKwh: offTakeResult.annualCompressorKwh,
      residualKwh: Math.abs(
        offTakeResult.annualSourceUsedKwh +
          offTakeResult.annualCompressorKwh -
          offTakeResult.annualDeliveredKwh,
      ),
    },
  };
}

const MONTH_ALIASES: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function normaliseHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/**
 * Parse a 12-row CSV monthly profile. Expected columns:
 *   month,supply_kw,demand_kw
 * Header names are case-insensitive; semicolon and tab delimiters also work.
 * Rows are re-ordered by month name when all names are recognised, otherwise
 * the file order Jan..Dec is assumed.
 */
export function parseMonthlyProfileCsv(csv: string): MonthlyProfilePoint[] {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length < 2) {
    throw new Error('CSV must contain a header and 12 monthly data rows.');
  }

  const splitLine = (line: string): string[] => line.split(/[,;\t]/).map((cell) => cell.trim());
  const firstCells = splitLine(lines[0] ?? '');
  const hasHeader = firstCells.some((cell) => normaliseHeader(cell) === 'month');
  const header = hasHeader ? firstCells.map(normaliseHeader) : [];

  let monthIndex = 0;
  let supplyIndex = 1;
  let demandIndex = 2;

  if (hasHeader) {
    const find = (aliases: string[]): number =>
      header.findIndex((cell) => aliases.includes(cell));
    monthIndex = find(['month']);
    supplyIndex = find([
      'supply_kw',
      'supply',
      'waste_heat_kw',
      'available_heat_kw',
      'source_heat_kw',
    ]);
    demandIndex = find(['demand_kw', 'demand', 'heat_demand_kw', 'district_heat_kw']);
    if (monthIndex < 0 || supplyIndex < 0 || demandIndex < 0) {
      throw new Error(
        'CSV header must contain month, supply_kw and demand_kw columns.',
      );
    }
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  if (dataLines.length !== 12) {
    throw new Error(`CSV must contain exactly 12 monthly rows; found ${dataLines.length}.`);
  }

  const parsed = dataLines.map((line, rowIndex) => {
    const cells = splitLine(line);
    const rawMonth = (cells[monthIndex] ?? '').trim();
    const supplyRaw = cells[supplyIndex];
    const demandRaw = cells[demandIndex];
    if (supplyRaw === undefined || demandRaw === undefined) {
      throw new Error(`Row ${rowIndex + 1} is missing a supply or demand value.`);
    }
    const supplyKw = Number(supplyRaw);
    const demandKw = Number(demandRaw);
    if (!Number.isFinite(supplyKw) || supplyKw < 0) {
      throw new Error(`Row ${rowIndex + 1} has an invalid supply_kw value.`);
    }
    if (!Number.isFinite(demandKw) || demandKw < 0) {
      throw new Error(`Row ${rowIndex + 1} has an invalid demand_kw value.`);
    }
    return {
      rawMonth,
      monthIndex: MONTH_ALIASES[rawMonth.toLowerCase()],
      supplyKw,
      demandKw,
    };
  });

  const allMonthsKnown = parsed.every((row) => row.monthIndex !== undefined);
  if (allMonthsKnown) {
    const seen = new Set<number>();
    for (const row of parsed) {
      const index = row.monthIndex;
      if (index === undefined || seen.has(index)) {
        throw new Error('CSV month names must be unique Jan-Dec values.');
      }
      seen.add(index);
    }
    if (seen.size !== 12) {
      throw new Error('CSV must cover all 12 months.');
    }
    return parsed
      .slice()
      .sort((a, b) => (a.monthIndex ?? 0) - (b.monthIndex ?? 0))
      .map((row) => ({
        month: MONTH_LABELS[row.monthIndex ?? 0] ?? 'Jan',
        supplyKw: row.supplyKw,
        demandKw: row.demandKw,
      }));
  }

  return parsed.map((row, index) => ({
    month: MONTH_LABELS[index] ?? `M${index + 1}`,
    supplyKw: row.supplyKw,
    demandKw: row.demandKw,
  }));
}

/** CSV template used by the UI download link. */
export function monthlyProfileCsvTemplate(): string {
  const rows = MONTH_LABELS.map((month, index) => {
    const supply = 1_000;
    const demand = Math.round(
      2_000 * (SEASONAL_DEMAND_FACTORS[index] ?? 0),
    );
    return `${month},${supply},${demand}`;
  });
  return ['month,supply_kw,demand_kw', ...rows].join('\n');
}
