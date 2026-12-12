import type { MonthlyProfilePoint, ScenarioInput } from './thermo';

export interface ScenarioPreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  input: ScenarioInput;
}

const edgeDc: ScenarioInput = {
  facility: {
    installedItPowerKw: 500,
    totalRatedPowerKw: 650,
    itLoadFactor: 0.55,
    coolingCop: 3.2,
    coolingOverheadFraction: 0.12,
    annualWaterM3: 1_800,
    renewableShare: 0.35,
    heatCaptureFraction: 0.6,
  },
  heatPump: {
    sourceTempC: 30,
    sinkTempC: 60,
    secondLawEfficiency: 0.5,
    approachTempK: 4,
    maxThermalCapacityKw: 400,
  },
  offTake: {
    peakDemandKw: 250,
    seasonal: true,
    customProfile: null,
  },
  economics: {
    electricityPriceEurPerKwh: 0.19,
    heatPriceEurPerKwh: 0.055,
    capexEur: 180_000,
    annualOpexEur: 9_000,
    discountRate: 0.07,
    avoidedCo2KgPerKwhHeat: 0.2,
    gridElectricityCo2KgPerKwh: 0.25,
  },
};

const colocation: ScenarioInput = {
  facility: {
    installedItPowerKw: 2_500,
    totalRatedPowerKw: 3_200,
    itLoadFactor: 0.7,
    coolingCop: 3.8,
    coolingOverheadFraction: 0.09,
    annualWaterM3: 9_000,
    renewableShare: 0.55,
    heatCaptureFraction: 0.85,
  },
  heatPump: {
    sourceTempC: 45,
    sinkTempC: 70,
    secondLawEfficiency: 0.55,
    approachTempK: 4,
    maxThermalCapacityKw: 2_000,
  },
  offTake: {
    peakDemandKw: 1_800,
    seasonal: true,
    customProfile: null,
  },
  economics: {
    electricityPriceEurPerKwh: 0.16,
    heatPriceEurPerKwh: 0.07,
    capexEur: 1_400_000,
    annualOpexEur: 55_000,
    discountRate: 0.06,
    avoidedCo2KgPerKwhHeat: 0.18,
    gridElectricityCo2KgPerKwh: 0.22,
  },
};

const aiCluster: ScenarioInput = {
  facility: {
    installedItPowerKw: 10_000,
    totalRatedPowerKw: 12_500,
    itLoadFactor: 0.85,
    coolingCop: 4.2,
    coolingOverheadFraction: 0.08,
    annualWaterM3: 40_000,
    renewableShare: 0.6,
    heatCaptureFraction: 0.9,
  },
  heatPump: {
    sourceTempC: 50,
    sinkTempC: 75,
    secondLawEfficiency: 0.5,
    approachTempK: 4,
    maxThermalCapacityKw: 7_500,
  },
  offTake: {
    peakDemandKw: 7_000,
    seasonal: true,
    customProfile: null,
  },
  economics: {
    electricityPriceEurPerKwh: 0.14,
    heatPriceEurPerKwh: 0.065,
    capexEur: 5_500_000,
    annualOpexEur: 220_000,
    discountRate: 0.08,
    avoidedCo2KgPerKwhHeat: 0.19,
    gridElectricityCo2KgPerKwh: 0.2,
  },
};

/**
 * Direct liquid cooling at 55 °C feeding a 45 °C fourth-generation district
 * network. With a 4 K approach the condenser term is below the evaporator
 * term, so the model selects direct exchange and the compressor is bypassed.
 * CAPEX covers only plate heat exchangers and piping.
 */
const directLiquid: ScenarioInput = {
  facility: {
    installedItPowerKw: 1_200,
    totalRatedPowerKw: 1_400,
    itLoadFactor: 0.8,
    coolingCop: 4.0,
    coolingOverheadFraction: 0.07,
    annualWaterM3: 3_500,
    renewableShare: 0.5,
    heatCaptureFraction: 0.9,
  },
  heatPump: {
    sourceTempC: 55,
    sinkTempC: 45,
    secondLawEfficiency: 0.55,
    approachTempK: 4,
    maxThermalCapacityKw: 3_000,
  },
  offTake: {
    peakDemandKw: 900,
    seasonal: true,
    customProfile: null,
  },
  economics: {
    electricityPriceEurPerKwh: 0.17,
    heatPriceEurPerKwh: 0.05,
    capexEur: 350_000,
    annualOpexEur: 18_000,
    discountRate: 0.06,
    avoidedCo2KgPerKwhHeat: 0.15,
    gridElectricityCo2KgPerKwh: 0.2,
  },
};

/**
 * Industrial and greenhouse off-take. Process heat runs all year, so the
 * demand profile never drops to zero and the annual ERF climbs well above the
 * seasonal district-heating cases.
 */
const INDUSTRIAL_DEMAND_KW: readonly number[] = [
  2_300, 2_150, 1_950, 1_650, 1_350, 1_150, 1_050, 1_100, 1_250, 1_550, 1_850, 2_250,
];

const INDUSTRIAL_SUPPLY_KW: readonly number[] = [
  1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912, 1_912,
];

const industrialMonths = [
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

const industrialProfile: MonthlyProfilePoint[] = industrialMonths.map((month, index) => ({
  month,
  supplyKw: INDUSTRIAL_SUPPLY_KW[index] ?? 1_912,
  demandKw: INDUSTRIAL_DEMAND_KW[index] ?? 1_900,
}));

const industrial: ScenarioInput = {
  facility: {
    installedItPowerKw: 3_000,
    totalRatedPowerKw: 3_600,
    itLoadFactor: 0.75,
    coolingCop: 3.6,
    coolingOverheadFraction: 0.1,
    annualWaterM3: 12_000,
    renewableShare: 0.45,
    heatCaptureFraction: 0.85,
  },
  heatPump: {
    sourceTempC: 60,
    sinkTempC: 75,
    secondLawEfficiency: 0.55,
    approachTempK: 4,
    maxThermalCapacityKw: 2_600,
  },
  offTake: {
    peakDemandKw: 2_000,
    seasonal: false,
    customProfile: industrialProfile,
  },
  economics: {
    electricityPriceEurPerKwh: 0.15,
    heatPriceEurPerKwh: 0.06,
    capexEur: 1_900_000,
    annualOpexEur: 60_000,
    discountRate: 0.07,
    avoidedCo2KgPerKwhHeat: 0.2,
    gridElectricityCo2KgPerKwh: 0.28,
  },
};

/**
 * Marginal case: a coal-heavy grid and a very high temperature lift. The heat
 * pump still delivers heat, but the net CO2 benefit turns negative and the
 * payback stretches out. Included to keep the tool honest.
 */
const highCarbon: ScenarioInput = {
  facility: {
    installedItPowerKw: 800,
    totalRatedPowerKw: 1_000,
    itLoadFactor: 0.7,
    coolingCop: 3.4,
    coolingOverheadFraction: 0.11,
    annualWaterM3: 4_000,
    renewableShare: 0.2,
    heatCaptureFraction: 0.8,
  },
  heatPump: {
    sourceTempC: 20,
    sinkTempC: 85,
    secondLawEfficiency: 0.45,
    approachTempK: 4,
    maxThermalCapacityKw: 500,
  },
  offTake: {
    peakDemandKw: 500,
    seasonal: true,
    customProfile: null,
  },
  economics: {
    electricityPriceEurPerKwh: 0.22,
    heatPriceEurPerKwh: 0.04,
    capexEur: 750_000,
    annualOpexEur: 30_000,
    discountRate: 0.08,
    avoidedCo2KgPerKwhHeat: 0.12,
    gridElectricityCo2KgPerKwh: 0.65,
  },
};

export const PRESETS: ScenarioPreset[] = [
  {
    id: 'edge-500',
    name: '500 kW Edge DC',
    tag: 'EDGE',
    description: 'Air-cooled edge site at the EU annual-reporting threshold.',
    input: edgeDc,
  },
  {
    id: 'colo-2500',
    name: '2.5 MW Colocation + 70°C District Heating',
    tag: 'COLOCATION',
    description: 'Liquid-assisted capture feeding a 70 °C district-heating loop.',
    input: colocation,
  },
  {
    id: 'ai-10mw',
    name: '10 MW AI Cluster',
    tag: 'AI CLUSTER',
    description: 'High-density liquid-cooled cluster with a large heat source.',
    input: aiCluster,
  },
  {
    id: 'direct-liquid-55',
    name: 'Direct Liquid Cooling → 4th-Gen DH',
    tag: 'DIRECT EXCHANGE',
    description:
      '55 °C liquid cooling into a 45 °C network. No compressor needed — plate exchangers and piping only.',
    input: directLiquid,
  },
  {
    id: 'industrial-greenhouse',
    name: 'Industrial & Greenhouse Off-take',
    tag: 'YEAR-ROUND',
    description:
      'Process heat for a greenhouse and food plant, with demand every month of the year.',
    input: industrial,
  },
  {
    id: 'high-carbon-marginal',
    name: 'High-Grid-Carbon Marginal Case',
    tag: 'MARGINAL',
    description:
      'Coal-heavy grid and an 85 °C sink. A deliberate stress case where net CO₂ can go negative.',
    input: highCarbon,
  },
];

export const DEFAULT_PRESET_ID = 'colo-2500';

export function cloneScenario(input: ScenarioInput): ScenarioInput {
  return {
    facility: { ...input.facility },
    heatPump: { ...input.heatPump },
    offTake: {
      ...input.offTake,
      customProfile: input.offTake.customProfile
        ? input.offTake.customProfile.map((point) => ({ ...point }))
        : null,
    },
    economics: { ...input.economics },
  };
}

export function getPreset(id: string): ScenarioPreset {
  const preset = PRESETS.find((candidate) => candidate.id === id);
  if (!preset) {
    throw new Error(`Unknown preset: ${id}`);
  }
  return preset;
}
