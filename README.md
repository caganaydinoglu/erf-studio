# ERF-Studio

[![CI](https://github.com/caganaydinoglu/erf-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/caganaydinoglu/erf-studio/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live-demo-b8402a)](https://caganaydinoglu.github.io/erf-studio/)

**[Open the live tool →](https://caganaydinoglu.github.io/erf-studio/)**

**CGN — data-centre waste-heat recovery and EU energy KPI feasibility studio.**
Built and maintained by **Çağan Aydınoğlu**.

**[Live demo](https://caganaydinoglu.github.io/erf-studio/)**

ERF-Studio is a zero-backend engineering web application. It evaluates whether
waste heat from a data centre can be upgraded with heat pumps and sold into a
district-heating network, and it previews the EU energy KPIs required for
data-centre reporting. Every calculation runs locally in the browser; nothing is
uploaded, logged or sent to a server.

> **Engineering estimate only.** ERF-Studio is not an official EU rating,
> certification, verification or compliance statement. See
> [Regulatory context and disclaimer](#regulatory-context-and-disclaimer).

---

## Stack

| Layer | Choice |
| --- | --- |
| UI | React 18 + TypeScript (strict) |
| Build | Vite 5 |
| Styling | Tailwind CSS 3, CSS-variable light/dark theme + print stylesheet |
| Typography | IBM Plex Sans (UI) + B612 (numbers), self-hosted |
| Charts | Recharts 2 |
| Tests | Vitest |
| Backend | **None** — static bundle, browser-only |

The calculation engine (`src/lib/thermo.ts`) is pure TypeScript with no React or
DOM dependency. It is the single source of truth for every number shown in the
UI and in exported reports.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest unit tests
npm run build      # type-check + production bundle in dist/
npm run preview    # serve the production build
```

Requirements: Node.js 20+ and npm (CI runs on Node 20).

---

## What the application does

1. **Facility KPIs.** Computes PUE, WUE, ERF and REF from installed IT power,
   load factor, cooling COP, overheads, water use and renewable sourcing.
2. **Regulatory screening.** Flags the ≥ 500 kW installed IT power annual
   reporting screen and the > 1 MW total rated power waste-heat feasibility
   screen.
3. **Heat-pump model.** Uses absolute temperatures, an exchanger approach
   (pinch) temperature, Carnot and second-law efficiency, an explicit First-Law
   residual check, a thermal-capacity cap, and a direct-exchange fallback when
   the source is already hotter than the network.
4. **Cooling co-benefit.** Credits the chiller electricity avoided by recovering
   source heat, reducing net facility energy and PUE.
5. **Seasonal off-take.** Compares constant or profiled IT waste heat with a
   12-month district-heating demand, including a summer shutdown. Custom
   12-row CSV profiles can be loaded.
6. **Economics and emissions.** Annual heat-pump electricity cost with a chiller
   credit, heat revenue, net cash flow, simple payback, 10-year NPV, and gross
   versus net avoided CO₂ against a grid emission factor.
7. **Sensitivity.** Re-runs the full annual model across heat price and sink
   temperature.
8. **Exports.** One-click JSON and CSV reports generated in the browser.

---

## Engineering model

### Symbols and units

| Symbol | Meaning | Unit |
| --- | --- | --- |
| `P_IT,inst` | installed IT power | kW |
| `P_rated` | total rated facility power | kW |
| `f_load` | average IT load factor | – (0–1) |
| `COP_cool` | cooling-system COP | – |
| `f_overhead` | non-cooling overhead | – (fraction of IT power) |
| `V_water` | annual water consumption | m³/yr |
| `f_renew` | renewable share of base electricity | – (0–1) |
| `f_capture` | recoverable fraction of IT heat | – (0–1) |
| `T_source`, `T_sink` | source / sink loop temperature | K |
| `ΔT_app` | exchanger approach (pinch) per side | K |
| `T_evap`, `T_cond` | evaporator / condenser temperature | K |
| `η_II` | second-law (exergy) efficiency | – (0–1) |
| `P_cap` | maximum useful thermal capacity | kW |
| `EF_grid` | grid electricity emission factor | kg CO₂e/kWh |
| `Q_out` | useful heat delivered by the heat pump | W or kWh |
| `W_comp` | compressor electric power | W or kWh |
| `Q_in` | source-side heat absorbed | W or kWh |

Internally the engine uses SI units: **W, J, K, kg, L**. Scenario inputs use
engineering units (kW, kWh, °C, m³) and are converted exactly once at the engine
boundary. All arithmetic uses the dot `.` as the decimal separator.

### 1. Facility energy, avoided cooling and PUE

```
E_IT             = P_IT,inst × f_load × 8760 h              [kWh/yr]
PUE_base         = 1 + 1 / COP_cool + f_overhead            [-]
E_facility,base  = E_IT × PUE_base                          [kWh/yr]
E_avoided-chiller= Q_recovered / COP_cool                   [kWh/yr]
E_facility       = max(0, E_facility,base + E_heatpump − E_avoided-chiller)
PUE              = E_facility / E_IT                        [-]
```

Every unit of source heat removed from the IT loop is a unit the chiller no
longer has to reject, so its compressor work falls by `Q_recovered / COP_cool`.
The heat-pump electricity is added and this chiller credit is subtracted. The
result is clamped at zero so a very large credit can never produce a negative
facility energy.

### 1b. Direct heat exchange (bypass mode)

When the source arrives hot enough, no compressor work is needed:

```
if T_cond ≤ T_evap:
    Q_out = Q_in
    W_comp = 0
    COP = n/a (direct)
    residual = 0
```

The engine does **not** throw in this case. Only genuine impossibilities raise a
`RangeError`: an exchanger temperature at or below absolute zero, or a
second-law efficiency outside `(0, 1]`.

### 2. WUE, ERF and REF

```
WUE  = V_water [L] / E_IT [kWh]            [L/kWh]
ERF  = Q_recovered / E_facility            [-]
REF  = E_renewable / E_facility            [-]
```

- `Q_recovered` is **source-side waste heat actually off-taken**, not the
  upgraded heat delivered to the network. This keeps ERF a measure of recovered
  waste heat rather than heat-pump output.
- `ERF_potential` is a counterfactual: all available source heat off-taken,
  divided by facility energy. The gap between `ERF` and `ERF_potential` is the
  seasonal / demand limitation.
- `E_renewable` is the renewable share applied to base facility electricity.

### 3. Heat-pump thermodynamics and approach ΔT

Absolute temperatures are used throughout:

```
T_K      = T_°C + 273.15
T_evap   = T_source − ΔT_app
T_cond   = T_sink + ΔT_app

COP_Carnot = T_cond / (T_cond − T_evap)
COP_real   = η_II × COP_Carnot
W_comp     = Q_out / COP_real
Q_in       = Q_out − W_comp
residual   = |Q_in + W_comp − Q_out|        (checked, should be ~0)
```

- The exchanger **approach (pinch) temperature** pushes the evaporator below
  the source loop and the condenser above the sink loop, so a larger ΔT reduces
  the effective Carnot COP. Default is 4 K, adjustable 0–10 K.
- If `T_cond ≤ T_evap` the plant bypasses the compressor (direct exchange, see
  above) instead of raising an error.
- `η_II` outside `(0, 1]` and absolute-zero crossings still throw a
  `RangeError`. The UI surfaces these as a model error.
- The First-Law residual is reported at a reference off-take and across annual
  energy totals. It is a numerical check, not a tuning parameter.
- `COP / (COP − 1)` is the heat multiplier: useful heat per unit of source heat.

### 4. Twelve-month off-take model

For each month `m` with `h_m` hours (non-leap year, Σ = 8760 h):

```
Q_supply,m    = P_IT,inst × f_load × f_capture × h_m           [kWh]
Q_demand,m    = P_peak × seasonal_factor_m × h_m               [kWh]
Q_max,m       = Q_supply,m × COP / (COP − 1)                   [kWh]
Q_delivered,m = min(Q_demand,m, Q_max,m, P_cap × h_m)          [kWh]
Q_source,m    = Q_delivered,m / (COP / (COP − 1))              [kWh]
E_comp,m      = Q_delivered,m / COP                            [kWh]
Q_curtailed,m = Q_supply,m − Q_source,m                        [kWh]
unmet,m       = Q_demand,m − Q_delivered,m                     [kWh]
```

`P_cap × h_m` is the **heat-pump thermal capacity cap**: the plant cannot
deliver more useful heat than its installed thermal rating, independent of how
much source heat is available. The shortfall is reported separately as
`capacity_limited_heat` so the UI can distinguish an undersized heat pump from
a summer shutdown or a weak source. In direct-exchange mode the source and
delivered heat are equal and the compressor term is zero.

The built-in seasonal demand factors are:

| Month | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Factor | 1.00 | 0.94 | 0.82 | 0.58 | 0.30 | 0 | 0 | 0 | 0.18 | 0.52 | 0.84 | 1.00 |

June–August are zero to represent the district-heating summer shutdown. This
curtails available waste heat and lowers the **actual** annual ERF relative to
`ERF_potential` — the effect is visible in the monthly chart and in the KPI
comparison.

A custom CSV profile replaces the built-in supply/demand shape. Supply in a
custom profile is the **available recoverable source heat** in kW; demand is the
**useful district-heating demand** in kW.

### 5. Economics, chiller credit and net CO₂

```
cost_electricity  = E_comp,total × price_electricity         [EUR/yr]
cooling_credit    = E_avoided-chiller × price_electricity    [EUR/yr]
net_electric_cost = cost_electricity − cooling_credit        [EUR/yr]
revenue_heat      = Q_delivered,total × price_heat           [EUR/yr]
net_cash_flow     = revenue_heat − net_electric_cost − O&M   [EUR/yr]
simple_payback    = CAPEX / net_cash_flow                    [years]
NPV_10            = −CAPEX + Σ_{t=1..10} net_cash_flow / (1+r)^t   [EUR]

gross_CO2         = Q_delivered,total × EF_heat / 1000               [t CO₂e/yr]
net_CO2           = (Q_delivered,total × EF_heat
                     − (E_comp,total − E_avoided-chiller) × EF_grid) / 1000
                                                                     [t CO₂e/yr]
```

`simple_payback` is `null` when net cash flow is zero or negative; the UI shows
`n/a`. `NPV_10` uses a constant nominal discount rate and constant annual cash
flow; no escalation, financing, taxes, outages or residual value are modelled.

- `EF_heat` (displaced-heat emission factor, kg CO₂e/kWh) is a **user
  assumption**, not an official factor.
- `EF_grid` (grid electricity emission factor, kg CO₂e/kWh, default 0.25) is also
  a user assumption. Net CO₂ subtracts the emissions of the net electricity the
  scheme consumes, so with a low COP and a dirty grid the net benefit can shrink
  to zero or go negative even while the gross figure stays positive.

---

## Monthly CSV format

Header (case-insensitive) and three columns:

```csv
month,supply_kw,demand_kw
Jan,1100,1800
Feb,1080,1600
...
Dec,1100,1800
```

Rules:

- Exactly **12 data rows**.
- Delimiters: comma, semicolon or tab.
- Month names must be Jan–Dec (short or long, case-insensitive). If all names
  are recognised, rows are sorted Jan→Dec; otherwise file order is used.
- `supply_kw` and `demand_kw` must be finite, non-negative numbers.
- Headers `month`, `supply_kw`/`supply`/`waste_heat_kw`, and
  `demand_kw`/`demand`/`heat_demand_kw` are accepted.
- A header is optional; a headerless file is read in Jan→Dec order.
- Lines starting with `#` and blank lines are ignored.

A ready-to-edit example is included at
[`public/example-monthly-profile.csv`](public/example-monthly-profile.csv), and
the UI can download an empty template.

---

## Inputs

| Group | Input | Range in UI | Notes |
| --- | --- | --- | --- |
| Facility | Installed IT power | 100–20,000 kW | drives the ≥ 500 kW screen |
| Facility | Total rated power | 100–30,000 kW | drives the > 1 MW screen |
| Facility | Average IT load factor | 10–100% | annual energy |
| Facility | Cooling COP | 2–8 | base PUE only |
| Facility | Non-cooling overhead | 0–30% of IT | base PUE only |
| Facility | Annual water | 0–100,000 m³/yr | WUE numerator |
| Facility | Recoverable heat fraction | 0–100% | source heat capture |
| Facility | Renewable share | 0–100% | REF numerator |
| Heat | Source temperature | −10–80 °C | below sink = heat pump; above = direct exchange possible |
| Heat | Sink temperature | 20–95 °C | district-heating flow |
| Heat | Second-law efficiency | 20–100% | realistic COP |
| Heat | Exchanger approach ΔT | 0–10 K | evaporator below source, condenser above sink |
| Heat | Heat-pump thermal capacity | 0–20,000 kW | caps monthly delivered heat |
| Heat | Peak demand | 0–20,000 kW | used when no custom CSV |
| Heat | Seasonal shutdown | on/off | June–August = 0 |
| Economics | Electricity price | €0.02–0.50/kWh | compressor cost |
| Economics | Heat price | €0.005–0.25/kWh | revenue |
| Economics | CAPEX | €0–20M | payback, NPV |
| Economics | Annual O&M | €0–2M/yr | net cash flow |
| Economics | Discount rate | 0–20% | 10-year NPV |
| Economics | Displaced-heat factor | 0–0.5 kg/kWh | gross CO₂ |
| Economics | Grid electricity factor | 0–0.8 kg/kWh | net CO₂ |

---

## Presets

| Preset | Installed IT | Total rated | Source → sink | Capacity | Intent |
| --- | --- | --- | --- | --- | --- |
| **500 kW Edge DC** | 500 kW | 650 kW | 30 → 60 °C | 400 kW | sits exactly on the annual-reporting screen |
| **2.5 MW Colocation + 70 °C District Heating** | 2,500 kW | 3,200 kW | 45 → 70 °C | 2,000 kW | liquid-assisted capture, both screens triggered |
| **10 MW AI Cluster** | 10,000 kW | 12,500 kW | 50 → 75 °C | 7,500 kW | high-density source, large off-take |
| **Direct Liquid Cooling → 4th-Gen DH** | 1,200 kW | 1,400 kW | 55 → 45 °C | 3,000 kW | direct exchange, zero compressor, €350k exchanger-only CAPEX |
| **Industrial & Greenhouse Off-take** | 3,000 kW | 3,600 kW | 60 → 75 °C | 2,600 kW | year-round process heat from a custom 12-month profile |
| **High-Grid-Carbon Marginal Case** | 800 kW | 1,000 kW | 20 → 85 °C | 500 kW | coal-heavy grid, net CO₂ can go negative |

All presets use a 4 K approach. Sink below source is a legitimate configuration:
the model then bypasses the heat pump and reports direct exchange. The
`direct-liquid-55` preset exists to demonstrate exactly that, and the
`high-carbon-marginal` preset is deliberately unfavourable so the tool does not
flatter every project. The industrial preset loads a 12-row CSV profile whose
demand never reaches zero, which lifts annual ERF well above the seasonal
district-heating cases.

Presets are starting points. Editing any value switches the scenario badge to
`custom`; **Reset preset** restores the last selected preset.

---

## Regulatory context and disclaimer

The studio references two EU instruments at a screening level:

- **Directive (EU) 2023/1791** (energy efficiency) — context for data-centre
  energy reporting and the obligation to assess waste-heat recovery options.
- **Delegated Regulation (EU) 2024/1364** — first-phase common Union framework
  for data-centre sustainability indicators. The studio previews PUE, WUE, ERF
  and REF in that spirit.

Threshold logic implemented:

```
annual_EU_reporting_required          = installed_IT_power_kW   >= 500
waste_heat_feasibility_required       = total_rated_power_kW    > 1000
```

These are the simplified screens requested for this engineering tool. They are
**not** a reproduction of the full legal text, national transposition, reporting
templates, verification process or delegated-act formulae. Thresholds, boundary
definitions and KPI formulae can change and are implemented differently by
member states.

**ERF-Studio is an engineering estimate, not an official EU rating,
certification, verification or compliance statement.** Do not present exported
reports as regulatory submissions. Confirm every boundary, factor and threshold
against the applicable delegated acts and national implementation before making
investment, procurement or compliance decisions.

Other modelling limits:

- Steady-state annual averages; no hourly dispatch, part-load curves, cycling or
  defrost penalties.
- Constant heat and electricity prices; no indexation.
- No network capacity constraints beyond the monthly demand profile and the
  heat-pump thermal capacity cap.
- No pumping energy, storage, transmission losses or backup heat source.
- Water use is an input, not modelled from cooling technology.
- Emission factors, prices and renewable share are user assumptions.
- The chiller credit assumes the recovered heat would otherwise be rejected by
  the cooling system at its rated COP; part-load chiller behaviour is not
  modelled.

---

## Exports

Both exports are generated client-side from the current scenario and result.

### JSON

```
reportType, reportVersion, brand, generatedAt, scenario, disclaimer,
units, assumptions, input, results { compliance, kpis, energy, heatPump,
firstLaw, economics }, monthly[12]
```

### CSV

Long-format records with `record_type, month, metric, unit, value`:

- `summary` — scenario, timestamp
- `disclaimer`
- `kpi` — PUE, PUE_base, WUE, ERF, ERF_potential, REF
- `energy` — IT, facility, heat-pump electricity, avoided chiller, net electricity, water
- `heat_pump` — mode, evaporator/condenser temperature, Carnot COP, real COP, First-Law residual
- `offtake` — source used, delivered, demand, summer curtailment, capacity-limited heat
- `compliance` — both boolean screens
- `economics` — revenue, gross cost, cooling credit, net cost, net flow, payback, NPV, gross and net CO₂
- `month` — six metrics per month
- `input` — key assumptions for traceability

---

## Tests

`src/lib/thermo.test.ts` verifies:

- explicit First-Law conservation (`Q_in + W_comp = Q_out`);
- the Carnot ceiling and the `η_II × COP_Carnot` relationship;
- a larger approach ΔT lowering the COP;
- direct-exchange fallback when `T_cond ≤ T_evap` (`compressorKwh = 0`,
  First-Law residual `= 0`);
- rejection of absolute-zero crossings and invalid `η_II`;
- avoided chiller cooling lowering net facility energy and PUE;
- net avoided CO₂ falling below gross, and turning negative with a low COP and a
  dirty grid;
- the heat-pump thermal-capacity cap cutting monthly delivery;
- KPI definitions and boundaries;
- `≥ 500 kW` and `> 1 MW` flag behaviour, including exact threshold edges;
- summer-shutdown curtailment lowering actual ERF below potential;
- annual First-Law residual ≈ 0;
- custom 12-row CSV parsing, sorting and validation;
- payback / NPV behaviour with and without off-take;
- all six published presets evaluating without error and keeping the First-Law
  residual below `1e-6`;
- the direct-exchange and high-carbon presets demonstrating their intended
  edge behaviour;
- the year-round industrial profile keeping demand positive every month and
  raising ERF above the seasonal cases.

Run with:

```bash
npm test
```

---

## Discoverability (SEO and AI answers)

The site ships a complete metadata layer so search engines and AI assistants can
find and quote it accurately:

- Descriptive `<title>`, meta description, Open Graph and Twitter card tags, and
  a canonical URL, all built in `index.html`.
- `JSON-LD` structured data: `WebSite`, `Person`, `SoftwareApplication` /
  `WebApplication` (category *EngineeringApplication*) and a `FAQPage` with the
  seven questions also shown in the UI.
- `public/sitemap.xml` with image entries, and `public/robots.txt` that allows
  crawling and names the major AI crawlers.
- `public/llms.txt`, a concise machine-readable summary for LLM tools: what the
  tool computes, the equations, the presets, the source links and the limits.
- A visible FAQ section (`src/components/Faq.tsx`) so the FAQ structured data is
  backed by real, user-readable content rather than markup alone.
- A `<noscript>` summary for crawlers that do not execute JavaScript.

### One-time activation steps (owner only)

1. Verify `https://caganaydinoglu.github.io/erf-studio/` in
   [Google Search Console](https://search.google.com/search-console) and submit
   `https://caganaydinoglu.github.io/erf-studio/sitemap.xml`.
2. Do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters) for
   Bing and Copilot.
3. Validate the structured data with the
   [Rich Results Test](https://search.google.com/test/rich-results).
4. Links from the GitHub repo, LinkedIn and engineering forums help ranking;
   there is no guarantee of a specific position or that an AI will cite the site.

---

## Continuous integration

GitHub Actions runs on every push and pull request to `main`
(`.github/workflows/ci.yml`):

```yaml
node-version: 20
steps: npm ci → npm test → npm run build
```

The badge at the top of this file reports the latest run on `main`.

---

## Project structure

```
erf-studio/
├── public/
│   ├── erf-architecture.jpg       # isometric site + district-heating illustration
│   ├── erf-heatpump-detail.jpg    # heat-pump skid cutaway
│   ├── example-monthly-profile.csv
│   ├── transparent_black_logo.png # CA monogram for light theme
│   ├── transparent_white_logo.png # CA monogram for dark theme
│   └── fonts/                     # IBM Plex Sans + B612 (self-hosted)
├── src/
│   ├── components/
│   │   ├── BrandMark.tsx          # theme-swapped CA monogram
│   │   ├── Charts.tsx             # theme-aware monthly, sensitivity, cash-flow charts
│   │   ├── EnergyFlow.tsx         # thermodynamic pipeline diagram + site illustration
│   │   ├── HeatPumpVisual.tsx     # live cycle SVG + equipment cutaway
│   │   ├── InfoTip.tsx            # plain-English KPI explanations
│   │   ├── KpiCard.tsx
│   │   ├── RangeField.tsx
│   │   └── Verdict.tsx            # executive verdict strip
│   ├── lib/
│   │   ├── thermo.ts              # pure engineering engine
│   │   ├── thermo.test.ts         # Vitest suite
│   │   ├── presets.ts             # six scenarios
│   │   └── report.ts              # JSON/CSV report builders
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .github/workflows/ci.yml      # Node 20 CI: npm ci, test, build
├── LICENSE                       # MIT
├── index.html
├── tailwind.config.js
├── vite.config.ts
└── tsconfig*.json
```

---

## Design notes

- **Typography.** Self-hosted (no network fetch) `IBM Plex Sans` for all UI text
  and `B612` for numbers, equations and codes. B612 was drawn by Airbus for
  cockpit displays: its digits share a single advance width, so live values
  never jitter, and the flat, instrument-like shapes stay readable at 11–12 px.
  It is deliberately not the usual Inter/Roboto/Plex-Mono numeric default.
  Body copy is 12–14 px; labels do not go below 11 px.
- **Executive verdict.** `Verdict.tsx` summarises payback, net annual cash flow
  and net CO₂ in one or two sentences, and switches to a warning tone with an
  explicit reason when any of them is unfavourable.
- **Engineering realism notes.** Non-blocking warnings flag an oversized CAPEX
  when direct exchange is selected, and a temperature lift above 55 K that
  normally calls for a two-stage or cascade heat pump.
- **Print / Save as PDF.** The header's `Print PDF` button calls
  `window.print()`. The `@media print` block forces a white engineering-paper
  palette (overriding both themes and the Tailwind RGB channel variables),
  hides the input panel, presets, buttons, theme toggle, InfoTips, sensitivity
  chart and methodology, and keeps the executive verdict, energy flow, KPIs,
  EU screening, monthly chart and economics on page-break-safe cards. The
  footer keeps the contact address on the printed sheet.
- **Theme.** Light is the default "Engineering Paper" theme (warm off-white
  `#f7f5f0`, near-black text, vermilion `#b8402a` accent). Dark is a low-glare
  deep neutral (`#14161a`) with a softer accent (`#f0714f`). Tokens live in
  `src/index.css` as `--bg`, `--surface`, `--surface-elevated`, `--border`,
  `--text-primary`, `--text-muted`, `--accent`, plus RGB channel variants for
  Tailwind opacity modifiers. The header toggle persists the choice in
  `localStorage` and the initial theme is applied before first paint.
- **Charts.** Recharts grid, axis, tooltip and series colours are passed per
  theme from `Charts.tsx`, so every chart re-renders with the active palette.
- **Energy flow.** `EnergyFlow.tsx` shows the pipeline IT load → captured waste
  heat → heat pump → district heating as an animated SVG, with the curtailed
  summer surplus as a separate proportional branch. An isometric illustration
  (`erf-architecture.jpg`) sits beside it and can be hidden with the schematic
  toggle. Everything updates live from the same `ScenarioResult` as the KPI
  cards.
- **Heat-pump visual.** `HeatPumpVisual.tsx` adds a live evaporator/condenser
  cycle diagram driven by the current temperatures and mode, plus a cutaway of
  the equipment skid (`erf-heatpump-detail.jpg`). In direct-exchange mode the
  diagram switches to the bypass loop and the skid is hidden, because no
  compressor is present.
- **Illustrations.** Both raster illustrations are illustrations, not
  photographs of a specific plant; they are excluded from the print summary and
  degrade gracefully if the asset is missing.
- **Explanations.** KPI cards and key terms carry an "i" control that opens a
  short plain-English explanation on hover, focus or click.
- **Methodology.** The equation reference is collapsed by default in a
  "Methodology & equations" accordion.
- **Motion.** Theme colours, tabs, preset selection and bar widths transition
  over 220–300 ms; `prefers-reduced-motion` disables animation.
- Sliders and numeric inputs are paired and kept in sync; all values are
  tabular-numeric.

---

## Author and contact

- **Author:** Çağan Aydınoğlu
- **Email:** [cagandev@icloud.com](mailto:cagandev@icloud.com)
- **Repository:** [github.com/caganaydinoglu/erf-studio](https://github.com/caganaydinoglu/erf-studio)

## License

Released under the [MIT License](LICENSE).

© 2026 CGN · Çağan Aydınoğlu. Engineering estimate — verify before use.
