import type { ScenarioInput, ScenarioResult } from './thermo';

export const REPORT_DISCLAIMER =
  'Engineering estimate produced by ERF-Studio. Not an official EU rating, certification, verification or compliance statement. Regulatory screens are simplified and must be confirmed against the applicable national implementation.';

export interface JsonReport {
  reportType: string;
  reportVersion: string;
  brand: string;
  generatedAt: string;
  scenario: string;
  disclaimer: string;
  units: Record<string, string>;
  assumptions: string[];
  input: ScenarioInput;
  results: {
    compliance: ScenarioResult['compliance'];
    kpis: ScenarioResult['kpis'];
    energy: ScenarioResult['energy'];
    heatPump: ScenarioResult['heatPump'];
    firstLaw: ScenarioResult['firstLaw'];
    economics: ScenarioResult['economics'];
  };
  monthly: ScenarioResult['offTake']['months'];
}

export function buildJsonReport(
  scenarioName: string,
  input: ScenarioInput,
  result: ScenarioResult,
  generatedAt = new Date(),
): JsonReport {
  return {
    reportType: 'ERF-Studio feasibility report',
    reportVersion: '1.0',
    brand: 'CGN',
    generatedAt: generatedAt.toISOString(),
    scenario: scenarioName,
    disclaimer: REPORT_DISCLAIMER,
    units: {
      power: 'kW',
      energy: 'kWh',
      temperature: 'degC / K',
      water: 'L; input m3',
      cop: '-',
      currency: 'EUR',
      emissions: 't CO2e/year',
    },
    assumptions: [
      'IT energy = installed IT power x average load factor x 8760 h.',
      'Base PUE = 1 + 1 / cooling COP + non-cooling overhead fraction.',
      'Exchanger approach: T_evap = T_source - approach; T_cond = T_sink + approach.',
      'Heat-pump COP = second-law efficiency x Carnot COP evaluated at T_evap and T_cond.',
      'If T_cond <= T_evap the heat pump is bypassed (direct exchange): Q_out = Q_in, W_comp = 0.',
      'Compressor power = Q_out / COP; source heat = Q_out - compressor power.',
      'Recovered waste heat counts source-side heat actually delivered, not heat-pump electricity.',
      'Avoided chiller electricity = Q_in / cooling COP; net facility energy subtracts it.',
      'PUE and ERF include net heat-pump electricity (compressor minus chiller credit).',
      'Delivered heat is capped by the heat-pump thermal capacity each month.',
      'Net avoided CO2 = gross displaced-heat CO2 - net electricity x grid emission factor.',
      'Simple payback ignores escalation, financing and residual value.',
      '10-year NPV uses a constant nominal discount rate and constant annual cash flow.',
      'Emission factors and renewable share are user assumptions, not official factors.',
      'Monthly demand uses the built-in seasonal shape unless a 12-row CSV profile is loaded.',
    ],
    input,
    results: {
      compliance: result.compliance,
      kpis: result.kpis,
      energy: result.energy,
      heatPump: result.heatPump,
      firstLaw: result.firstLaw,
      economics: result.economics,
    },
    monthly: result.offTake.months,
  };
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null) {
    return '';
  }
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function csvRow(cells: Array<string | number | boolean | null>): string {
  return cells.map(csvCell).join(',');
}

function fixed(value: number | null, digits = 3): string {
  return value === null ? '' : value.toFixed(digits);
}

export function buildCsvReport(
  scenarioName: string,
  input: ScenarioInput,
  result: ScenarioResult,
  generatedAt = new Date(),
): string {
  const rows: string[] = [];
  rows.push(csvRow(['record_type', 'month', 'metric', 'unit', 'value']));
  rows.push(csvRow(['summary', '', 'scenario', '', scenarioName]));
  rows.push(csvRow(['summary', '', 'generated_at', 'ISO 8601', generatedAt.toISOString()]));
  rows.push(csvRow(['disclaimer', '', REPORT_DISCLAIMER, '', '']));

  rows.push(csvRow(['kpi', '', 'PUE', '-', fixed(result.kpis.pue, 4)]));
  rows.push(csvRow(['kpi', '', 'PUE_base', '-', fixed(result.kpis.pueBase, 4)]));
  rows.push(csvRow(['kpi', '', 'WUE', 'L/kWh', fixed(result.kpis.wueLitersPerKwh, 4)]));
  rows.push(csvRow(['kpi', '', 'ERF', '-', fixed(result.kpis.erf, 4)]));
  rows.push(csvRow(['kpi', '', 'ERF_potential', '-', fixed(result.kpis.erfPotential, 4)]));
  rows.push(csvRow(['kpi', '', 'REF', '-', fixed(result.kpis.ref, 4)]));

  rows.push(
    csvRow([
      'energy',
      '',
      'annual_IT_energy',
      'kWh',
      fixed(result.energy.itEnergyKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'energy',
      '',
      'annual_facility_energy',
      'kWh',
      fixed(result.energy.facilityEnergyKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'energy',
      '',
      'heat_pump_electricity',
      'kWh',
      fixed(result.energy.heatPumpElectricityKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'energy',
      '',
      'avoided_chiller_electricity',
      'kWh',
      fixed(result.energy.avoidedCoolingKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'energy',
      '',
      'net_electricity',
      'kWh',
      fixed(result.energy.netElectricityKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'energy',
      '',
      'annual_water',
      'L',
      fixed(result.energy.annualWaterLiters, 1),
    ]),
  );

  rows.push(csvRow(['heat_pump', '', 'mode', '-', result.heatPump.mode]));
  rows.push(csvRow(['heat_pump', '', 'T_evap', 'K', fixed(result.heatPump.tEvapK, 2)]));
  rows.push(csvRow(['heat_pump', '', 'T_cond', 'K', fixed(result.heatPump.tCondK, 2)]));
  rows.push(
    csvRow(['heat_pump', '', 'COP_Carnot', '-', fixed(result.heatPump.copCarnot, 3)]),
  );
  rows.push(csvRow(['heat_pump', '', 'COP_real', '-', fixed(result.heatPump.cop, 3)]));
  rows.push(
    csvRow([
      'heat_pump',
      '',
      'first_law_residual',
      'kWh',
      fixed(result.firstLaw.residualKwh, 9),
    ]),
  );

  rows.push(
    csvRow([
      'offtake',
      '',
      'annual_source_heat_used',
      'kWh',
      fixed(result.offTake.annualSourceUsedKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'offtake',
      '',
      'annual_heat_delivered',
      'kWh',
      fixed(result.offTake.annualDeliveredKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'offtake',
      '',
      'annual_heat_demand',
      'kWh',
      fixed(result.offTake.annualDemandKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'offtake',
      '',
      'summer_curtailment',
      'kWh',
      fixed(result.offTake.summerCurtailmentKwh, 1),
    ]),
  );
  rows.push(
    csvRow([
      'offtake',
      '',
      'capacity_limited_heat',
      'kWh',
      fixed(result.offTake.capacityLimitedKwh, 1),
    ]),
  );

  rows.push(
    csvRow([
      'compliance',
      '',
      'EU_annual_reporting_required',
      'boolean',
      result.compliance.annualEuReportingRequired,
    ]),
  );
  rows.push(
    csvRow([
      'compliance',
      '',
      'waste_heat_feasibility_required',
      'boolean',
      result.compliance.wasteHeatFeasibilityRequired,
    ]),
  );

  rows.push(
    csvRow([
      'economics',
      '',
      'annual_heat_revenue',
      'EUR/year',
      fixed(result.economics.annualHeatRevenueEur, 0),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'annual_electricity_cost',
      'EUR/year',
      fixed(result.economics.annualElectricityCostEur, 0),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'annual_cooling_credit',
      'EUR/year',
      fixed(result.economics.annualCoolingCreditEur, 0),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'net_electricity_cost',
      'EUR/year',
      fixed(result.economics.netElectricityCostEur, 0),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'net_annual_cash_flow',
      'EUR/year',
      fixed(result.economics.netAnnualCashFlowEur, 0),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'simple_payback',
      'years',
      fixed(result.economics.simplePaybackYears, 2),
    ]),
  );
  rows.push(
    csvRow(['economics', '', 'NPV_10y', 'EUR', fixed(result.economics.npv10Eur, 0)]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'gross_avoided_CO2',
      't CO2e/year',
      fixed(result.economics.grossAvoidedCo2TonnesPerYear, 2),
    ]),
  );
  rows.push(
    csvRow([
      'economics',
      '',
      'net_avoided_CO2',
      't CO2e/year',
      fixed(result.economics.netAvoidedCo2TonnesPerYear, 2),
    ]),
  );

  for (const month of result.offTake.months) {
    rows.push(
      csvRow([
        'month',
        month.month,
        'available_waste_heat',
        'kWh',
        fixed(month.supplyKwh, 1),
      ]),
    );
    rows.push(
      csvRow(['month', month.month, 'district_heat_demand', 'kWh', fixed(month.demandKwh, 1)]),
    );
    rows.push(
      csvRow(['month', month.month, 'heat_delivered', 'kWh', fixed(month.deliveredKwh, 1)]),
    );
    rows.push(
      csvRow(['month', month.month, 'source_heat_used', 'kWh', fixed(month.sourceUsedKwh, 1)]),
    );
    rows.push(
      csvRow([
        'month',
        month.month,
        'compressor_electricity',
        'kWh',
        fixed(month.compressorKwh, 1),
      ]),
    );
    rows.push(
      csvRow(['month', month.month, 'curtailed_source', 'kWh', fixed(month.curtailedKwh, 1)]),
    );
  }

  rows.push(csvRow(['input', '', 'installed_IT_power', 'kW', input.facility.installedItPowerKw]));
  rows.push(
    csvRow(['input', '', 'total_rated_power', 'kW', input.facility.totalRatedPowerKw]),
  );
  rows.push(csvRow(['input', '', 'source_temperature', 'degC', input.heatPump.sourceTempC]));
  rows.push(csvRow(['input', '', 'sink_temperature', 'degC', input.heatPump.sinkTempC]));
  rows.push(
    csvRow([
      'input',
      '',
      'second_law_efficiency',
      '-',
      input.heatPump.secondLawEfficiency,
    ]),
  );
  rows.push(
    csvRow(['input', '', 'approach_temperature', 'K', input.heatPump.approachTempK]),
  );
  rows.push(
    csvRow([
      'input',
      '',
      'max_thermal_capacity',
      'kW',
      input.heatPump.maxThermalCapacityKw,
    ]),
  );
  rows.push(
    csvRow([
      'input',
      '',
      'grid_electricity_co2_factor',
      'kg CO2e/kWh',
      input.economics.gridElectricityCo2KgPerKwh,
    ]),
  );

  return rows.join('\n');
}
