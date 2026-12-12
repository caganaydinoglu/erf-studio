import { useState } from 'react';
import type { HeatPumpPerformance } from '../lib/thermo';

interface HeatPumpVisualProps {
  heatPump: HeatPumpPerformance;
  approachTempK: number;
  secondLawEfficiency: number;
}

const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/**
 * Two complementary visuals for the heat-pump card:
 *  1. a live SVG of the thermodynamic cycle, driven by the current result;
 *  2. an isometric equipment illustration of a water-source heat-pump skid.
 * Both sit on a dark instrument plate so they read the same in light and dark
 * themes. The plate is intentionally excluded from the print summary.
 */
export default function HeatPumpVisual({
  heatPump,
  approachTempK,
  secondLawEfficiency,
}: HeatPumpVisualProps) {
  const [hasSkidImage, setHasSkidImage] = useState(true);
  const isDirect = heatPump.mode === 'direct-exchange';
  const evapC = nf1.format(heatPump.tEvapK - 273.15);
  const condC = nf1.format(heatPump.tCondK - 273.15);

  return (
    <div data-print-hide className="mt-4 space-y-3">
      <figure className="overflow-hidden rounded-xl border border-line bg-[#14161a]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 text-[11px] text-[#a3a7ae]">
          <figcaption className="font-medium text-[#eceae4]">
            {isDirect ? 'Direct heat-exchanger bypass loop' : 'Thermodynamic heat-pump cycle'}
          </figcaption>
          <span className="mono">
            ΔT_app {nf1.format(approachTempK)} K · η_II{' '}
            {Math.round(secondLawEfficiency * 100)}%
          </span>
        </div>
        <svg
          viewBox="0 0 480 105"
          className="h-auto w-full select-none"
          role="img"
          aria-label={
            isDirect
              ? `Heat pump bypassed: evaporator ${evapC} °C, condenser ${condC} °C, compressor power zero`
              : `Heat pump cycle: evaporator ${evapC} °C, condenser ${condC} °C, COP ${heatPump.cop?.toFixed(2) ?? 'undefined'}`
          }
        >
          <path
            d="M 108 52 L 185 52"
            fill="none"
            stroke="rgba(111,211,166,0.22)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 295 52 L 372 52"
            fill="none"
            stroke="rgba(240,113,79,0.25)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 108 52 L 185 52"
            fill="none"
            stroke="#6fd3a6"
            strokeWidth="2.2"
            strokeDasharray="5 11"
            strokeLinecap="round"
            className="flow-line"
          />
          <path
            d="M 295 52 L 372 52"
            fill="none"
            stroke={isDirect ? '#6fd3a6' : '#f0714f'}
            strokeWidth="2.2"
            strokeDasharray="5 11"
            strokeLinecap="round"
            className="flow-line"
          />

          <g transform="translate(8, 18)">
            <rect width="100" height="68" rx="8" fill="#1b1e24" stroke="#30353d" strokeWidth="1.2" />
            <text x="50" y="21" textAnchor="middle" fill="#6fd3a6" fontSize="9.5" fontWeight="600">
              EVAPORATOR
            </text>
            <text x="50" y="42" textAnchor="middle" fill="#eceae4" fontSize="14" fontWeight="700">
              {evapC} °C
            </text>
            <text x="50" y="57" textAnchor="middle" fill="#a3a7ae" fontSize="9">
              Q_in absorbed
            </text>
          </g>

          <g transform="translate(185, 18)">
            <rect
              width="110"
              height="68"
              rx="8"
              fill="#1b1e24"
              stroke={isDirect ? '#6fd3a6' : '#f0714f'}
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <text
              x="55"
              y="21"
              textAnchor="middle"
              fill={isDirect ? '#6fd3a6' : '#f0714f'}
              fontSize="9.5"
              fontWeight="600"
            >
              {isDirect ? 'DIRECT BYPASS' : 'COMPRESSOR'}
            </text>
            <text x="55" y="42" textAnchor="middle" fill="#eceae4" fontSize="13.5" fontWeight="700">
              {isDirect ? 'W_comp = 0' : `COP ${heatPump.cop?.toFixed(2) ?? '—'}`}
            </text>
            <text x="55" y="57" textAnchor="middle" fill="#a3a7ae" fontSize="9">
              {isDirect ? 'Plate exchanger' : 'Mechanical lift'}
            </text>
          </g>

          <g transform="translate(372, 18)">
            <rect width="100" height="68" rx="8" fill="#1b1e24" stroke="#30353d" strokeWidth="1.2" />
            <text x="50" y="21" textAnchor="middle" fill="#f0714f" fontSize="9.5" fontWeight="600">
              CONDENSER
            </text>
            <text x="50" y="42" textAnchor="middle" fill="#eceae4" fontSize="14" fontWeight="700">
              {condC} °C
            </text>
            <text x="50" y="57" textAnchor="middle" fill="#a3a7ae" fontSize="9">
              Q_out delivered
            </text>
          </g>
        </svg>
      </figure>

      {hasSkidImage && !isDirect ? (
        <figure className="relative overflow-hidden rounded-xl border border-line bg-[#14161a]">
          <img
            src={`${import.meta.env.BASE_URL}erf-heatpump-detail.jpg`}
            alt="Isometric cutaway of an industrial water-source heat-pump skid with plate heat exchangers, compressor and buffer vessel"
            width={1440}
            height={810}
            loading="lazy"
            decoding="async"
            className="aspect-[16/9] w-full object-cover"
            onError={() => setHasSkidImage(false)}
          />
          <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2">
            <p className="text-[11px] font-medium text-[#eceae4]">
              Industrial water-source heat pump &amp; buffer skid
            </p>
            <p className="text-[10px] text-[#a3a7ae]">
              Plate heat exchangers · twin-screw compressor · thermal buffer vessel
            </p>
          </figcaption>
        </figure>
      ) : null}
    </div>
  );
}
