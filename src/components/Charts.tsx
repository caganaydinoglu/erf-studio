import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyOffTakeResult } from '../lib/thermo';

export type ChartTheme = 'light' | 'dark';

interface Palette {
  grid: string;
  axis: string;
  tooltipBg: string;
  tooltipBorder: string;
  text: string;
  muted: string;
  accent: string;
  positive: string;
  demand: string;
  secondary: string;
  limit: string;
  area: string;
}

const PALETTES: Record<ChartTheme, Palette> = {
  light: {
    grid: '#e4dfd4',
    axis: '#6b665c',
    tooltipBg: '#ffffff',
    tooltipBorder: '#ded9cd',
    text: '#171614',
    muted: '#5f5b52',
    accent: '#b8402a',
    positive: '#1f7a55',
    demand: '#c8c2b5',
    secondary: '#3d74a6',
    limit: '#a9a294',
    area: 'rgba(184, 64, 42, 0.07)',
  },
  dark: {
    grid: '#2a2f37',
    axis: '#9ba1aa',
    tooltipBg: '#22262d',
    tooltipBorder: '#3a404a',
    text: '#eceae4',
    muted: '#a3a7ae',
    accent: '#f0714f',
    positive: '#6fd3a6',
    demand: '#59606b',
    secondary: '#7fb4e8',
    limit: '#7c838d',
    area: 'rgba(240, 113, 79, 0.09)',
  },
};

function compact(value: number): string {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  palette,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  unit: string;
  palette: Palette;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  return (
    <div
      className="rounded-lg border px-3 py-2 shadow-popover"
      style={{
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        color: palette.text,
      }}
    >
      <p className="mb-1.5 text-[11px] font-medium" style={{ color: palette.muted }}>
        {String(label)}
      </p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey ?? entry.name} className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color ?? palette.text }}
            />
            <span className="text-[12px]" style={{ color: palette.muted }}>
              {entry.name}
            </span>
            <span className="mono ml-auto text-[12px] font-medium">
              {typeof entry.value === 'number'
                ? `${compact(entry.value)} ${unit}`
                : String(entry.value ?? '')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface MonthlyChartProps {
  months: MonthlyOffTakeResult[];
  heatMultiplier: number;
  theme: ChartTheme;
}

export function MonthlyChart({ months, heatMultiplier, theme }: MonthlyChartProps) {
  const palette = PALETTES[theme];
  const data = months.map((month) => ({
    month: month.month,
    demand: month.demandKwh / 1_000,
    delivered: month.deliveredKwh / 1_000,
    source: month.supplyKwh / 1_000,
    maxDeliverable: (month.supplyKwh * heatMultiplier) / 1_000,
    curtailed: month.curtailedKwh / 1_000,
  }));

  return (
    <div className="print-chart h-[330px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -8 }}>
          <CartesianGrid stroke={palette.grid} strokeDasharray="2 6" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} dy={8} />
          <YAxis
            tickFormatter={(value: number) => compact(value)}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip
            cursor={{ fill: palette.area }}
            content={<ChartTooltip unit="MWh" palette={palette} />}
          />
          <Legend verticalAlign="top" align="left" height={34} iconType="circle" iconSize={7} />
          <ReferenceArea
            x1="Jun"
            x2="Aug"
            fill={palette.area}
            stroke="none"
            label={{
              value: 'Summer shutdown',
              position: 'insideTop',
              fill: palette.axis,
              fontSize: 11,
              fontFamily: 'IBM Plex Sans',
            }}
          />
          <Bar
            dataKey="demand"
            name="District heat demand"
            fill={palette.demand}
            radius={[3, 3, 0, 0]}
            barSize={14}
          />
          <Bar
            dataKey="delivered"
            name="Heat delivered"
            fill={palette.accent}
            radius={[3, 3, 0, 0]}
            barSize={14}
          />
          <Line
            type="monotone"
            dataKey="source"
            name="Available source heat"
            stroke={palette.positive}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: palette.positive, stroke: palette.tooltipBg, strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="maxDeliverable"
            name="Heat-pump limit"
            stroke={palette.limit}
            strokeDasharray="3 5"
            strokeWidth={1.3}
            dot={false}
            activeDot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface SensitivityPoint {
  x: number;
  payback: number | null;
  npv?: number;
  cop?: number | null;
}

interface SensitivityChartProps {
  mode: 'price' | 'temperature';
  data: SensitivityPoint[];
  currentX: number;
  theme: ChartTheme;
}

export function SensitivityChart({ mode, data, currentX, theme }: SensitivityChartProps) {
  const palette = PALETTES[theme];
  const isPrice = mode === 'price';
  return (
    <div className="print-chart h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: -10 }}>
          <CartesianGrid stroke={palette.grid} strokeDasharray="2 6" vertical={false} />
          <XAxis
            dataKey="x"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickCount={5}
            tickLine={false}
            axisLine={false}
            dy={8}
            tickFormatter={(value: number) =>
              isPrice ? `€${value.toFixed(3)}` : `${Math.round(value)}°C`
            }
          />
          <YAxis
            yAxisId="left"
            tickFormatter={(value: number) => `${value.toFixed(1)}y`}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tickFormatter={(value: number) => (isPrice ? compact(value) : value.toFixed(1))}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip
            cursor={{ stroke: palette.limit, strokeDasharray: '3 4' }}
            content={<ChartTooltip unit={isPrice ? 'EUR / yr' : 'years · COP'} palette={palette} />}
          />
          <Legend verticalAlign="top" align="left" height={32} iconType="circle" iconSize={7} />
          <ReferenceLine
            yAxisId="left"
            x={currentX}
            stroke={palette.limit}
            strokeDasharray="3 4"
          />
          {isPrice ? (
            <Bar
              yAxisId="right"
              dataKey="npv"
              name="10-year NPV (EUR)"
              fill={palette.positive}
              fillOpacity={0.35}
              radius={[3, 3, 0, 0]}
              barSize={12}
            />
          ) : (
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="cop"
              name="Real COP"
              stroke={palette.positive}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, fill: palette.positive, stroke: palette.tooltipBg, strokeWidth: 2 }}
            />
          )}
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="payback"
            name="Simple payback (years)"
            stroke={palette.accent}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: palette.accent, stroke: palette.tooltipBg, strokeWidth: 2 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

interface CashFlowChartProps {
  capex: number;
  netAnnualCashFlow: number;
  theme: ChartTheme;
}

export function CashFlowChart({ capex, netAnnualCashFlow, theme }: CashFlowChartProps) {
  const palette = PALETTES[theme];
  const data = Array.from({ length: 11 }, (_, year) => ({
    year,
    cumulative: year === 0 ? -capex : -capex + netAnnualCashFlow * year,
  }));

  return (
    <div className="print-chart print-chart--small h-[120px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="cashGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.accent} stopOpacity={0.3} />
              <stop offset="100%" stopColor={palette.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="year" hide />
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip
            cursor={{ stroke: palette.limit }}
            content={<ChartTooltip unit="EUR" palette={palette} />}
          />
          <ReferenceLine y={0} stroke={palette.grid} strokeDasharray="2 4" />
          <Area
            type="monotone"
            dataKey="cumulative"
            name="Cumulative cash flow"
            stroke={palette.accent}
            strokeWidth={2}
            fill="url(#cashGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
