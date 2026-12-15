/**
 * A geometric pattern generated from a number. The same document always gets
 * the same cover, which makes it easy to recognise on the dashboard.
 */
const INK = "#14213d";
const COBALT = "#1f4bff";
const SUN = "#ffc531";
const TOMATO = "#ff5a3c";
const MINT = "#3ccb9b";
const SKY = "#9ccbff";
const PINK = "#ffc7dd";
const WHITE = "#ffffff";

// Background first, then the colours of the shapes.
const PALETTES = [
  [COBALT, SUN, TOMATO, WHITE],
  [PINK, TOMATO, COBALT, INK],
  [SUN, INK, COBALT, WHITE],
  [INK, MINT, TOMATO, SKY],
  [SKY, COBALT, TOMATO, WHITE],
  [MINT, INK, SUN, WHITE],
  [TOMATO, INK, PINK, SUN],
];

// Shapes drawn in a 10 x 10 tile.
const SHAPES = [
  "M0 0H10A10 10 0 0 1 0 10Z", // quarter circle
  "M0 0H10A10 10 0 0 1 0 10Z",
  "M0 0A5 5 0 0 0 10 0Z", // half circle
  "M0 5A5 5 0 1 0 10 5A5 5 0 1 0 0 5Z", // circle
  "M0 0H10L0 10Z", // triangle
];

/** Small seeded random number generator (mulberry32). */
function randomFrom(seed: number) {
  let state = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Props {
  seed: number;
  cols: number;
  rows: number;
  className?: string;
}

export function Cover({ seed, cols, rows, className }: Props) {
  const random = randomFrom(seed);
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const [background, ...colors] = PALETTES[seed % PALETTES.length];

  const tiles = Array.from({ length: cols * rows }, (_, i) => {
    const x = (i % cols) * 10;
    const y = Math.floor(i / cols) * 10;
    const shapeColor = pick(colors);
    const tileColor = random() < 0.3 ? pick(colors.filter((c) => c !== shapeColor)) : background;
    return (
      <g key={i} transform={`translate(${x} ${y})`}>
        {/* Tiles and shapes are slightly oversized, so no hairlines show between them. */}
        <rect width="10.1" height="10.1" fill={tileColor} />
        {random() < 0.85 && (
          <path
            d={pick(SHAPES)}
            fill={shapeColor}
            stroke={shapeColor}
            strokeWidth="0.15"
            transform={`rotate(${pick([0, 90, 180, 270])} 5 5)`}
          />
        )}
      </g>
    );
  });

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${cols * 10} ${rows * 10}`}
      preserveAspectRatio="xMidYMid slice"
      className={`block ${className ?? ""}`}
    >
      {tiles}
    </svg>
  );
}
