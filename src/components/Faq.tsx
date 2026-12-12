interface FaqItem {
  question: string;
  answer: string;
}

/**
 * Visible FAQ. The same questions and answers are published as FAQPage
 * structured data in index.html, so search engines and AI crawlers can quote
 * them directly. Keep the two lists in sync when editing.
 */
const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What is ERF (Energy Reuse Factor)?',
    answer:
      'ERF is the share of total facility energy that leaves the site as useful recovered heat. ERF-Studio computes it as source-side waste heat actually delivered to the network, divided by total facility energy, including heat-pump electricity and net of the chiller load that recovery removes.',
  },
  {
    question: 'How does ERF-Studio calculate PUE?',
    answer:
      'PUE is total facility energy divided by IT energy. The tool starts from installed IT power, average load factor and cooling COP, adds non-cooling overheads and heat-pump electricity, then subtracts the chiller electricity avoided by recovering heat. The result is a transparent engineering estimate, not a metered value.',
  },
  {
    question: 'What does Directive (EU) 2023/1791 require for data centres?',
    answer:
      'Data centres with an installed IT power of 500 kW or more must report their energy performance annually under the recast Energy Efficiency Directive. ERF-Studio uses that threshold as a screening flag, and also screens whether a waste-heat recovery feasibility assessment applies above 1 MW of total rated power. National implementation prevails.',
  },
  {
    question: 'Which KPIs does Delegated Regulation (EU) 2024/1364 introduce?',
    answer:
      'The first-phase common Union framework covers PUE, WUE, ERF and REF together with supporting parameters such as installed power, energy consumption and water use. ERF-Studio previews those four KPIs as engineering estimates; it is not an official reporting, verification or certification tool.',
  },
  {
    question: 'What is direct heat exchange in a district-heating retrofit?',
    answer:
      'When the captured coolant is already warmer than the network after exchanger losses, no compressor is needed. The heat pump is bypassed, compressor power is zero and useful heat equals the captured source heat. A larger exchanger approach temperature makes this case less likely.',
  },
  {
    question: 'Why does the heat-exchanger approach temperature reduce COP?',
    answer:
      'The evaporator must run below the source loop and the condenser above the network flow. Every kelvin of approach widens the effective temperature lift, and Carnot COP falls as lift grows. ERF-Studio applies the approach to both sides and evaluates the Carnot COP at the resulting evaporator and condenser temperatures.',
  },
  {
    question: 'Can data centre waste-heat recovery increase CO₂ emissions?',
    answer:
      'Yes. With a low heat-pump COP and a high-carbon electricity grid, the extra compressor electricity can emit more CO₂ than the displaced heat saves. The net avoided emissions then turn negative. The High-Grid-Carbon Marginal Case preset demonstrates this deliberately unfavourable outcome.',
  },
];

function Chevron() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="mt-0.5 shrink-0 text-muted transition-transform duration-300 ease-out group-open:rotate-180"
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

export default function Faq() {
  return (
    <section
      data-print-hide
      className="card mt-5 rounded-2xl p-4 sm:p-5"
      aria-labelledby="faq-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="faq-heading" className="text-[15px] font-semibold text-ink">
            Questions engineers ask
          </h2>
          <p className="mt-0.5 max-w-[70ch] text-[12px] leading-relaxed text-muted">
            The definitions behind the numbers, and where this model stops.
          </p>
        </div>
        <a
          href="https://github.com/caganaydinoglu/erf-studio/blob/main/README.md"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:bg-raised hover:text-ink"
        >
          Full methodology
        </a>
      </div>

      <div className="mt-4 divide-y divide-line border-t border-line">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group py-3">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[13px] font-medium text-ink transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <Chevron />
            </summary>
            <p className="mt-2 max-w-[88ch] pr-6 text-[12.5px] leading-relaxed text-muted">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
