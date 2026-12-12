interface BrandMarkProps {
  theme: 'light' | 'dark';
  /** Rendered height of the monogram in pixels. */
  size?: number;
}

// The source artwork is a 1024x1024 canvas whose ink occupies x 210-863 and
// y 288-769. Those fractions let us crop the transparent padding with CSS so
// the monogram sits optically at the requested size.
const INK_WIDTH_FRACTION = 0.638;
const INK_HEIGHT_FRACTION = 0.47;
const INK_LEFT_FRACTION = 0.205;
const INK_TOP_FRACTION = 0.281;

export default function BrandMark({ theme, size = 26 }: BrandMarkProps) {
  const imageSize = size / INK_HEIGHT_FRACTION;
  const width = size * (INK_WIDTH_FRACTION / INK_HEIGHT_FRACTION);

  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden align-middle"
      style={{ width, height: size }}
    >
      <img
        src={
          `${import.meta.env.BASE_URL}${theme === 'dark' ? 'transparent_white_logo.png' : 'transparent_black_logo.png'}`
        }
        alt="CGN — Çağan Aydınoğlu"
        width={1024}
        height={1024}
        draggable={false}
        data-print-hide
        className="absolute max-w-none select-none"
        style={{
          width: imageSize,
          height: imageSize,
          left: -INK_LEFT_FRACTION * imageSize,
          top: -INK_TOP_FRACTION * imageSize,
        }}
      />
      {/* Always black ink on the white print sheet, regardless of screen theme. */}
      <img
        src={`${import.meta.env.BASE_URL}transparent_black_logo.png`}
        alt="CGN — Çağan Aydınoğlu"
        width={1024}
        height={1024}
        draggable={false}
        aria-hidden="true"
        className="print-only absolute max-w-none select-none"
        style={{
          width: imageSize,
          height: imageSize,
          left: -INK_LEFT_FRACTION * imageSize,
          top: -INK_TOP_FRACTION * imageSize,
        }}
      />
    </span>
  );
}
