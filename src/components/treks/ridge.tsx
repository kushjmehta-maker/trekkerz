import { cn } from 'cn';

/** Every ridge shares one vertical scale, so a higher trek always draws a taller ridge. */
export const RIDGE_FLOOR_M = 1200;
export const RIDGE_TOP_M = 5600;

export interface RidgeShape {
  area: string;
  line: string;
  /** Summit position as fractions of the drawing's width and height. */
  summit: { x: number; y: number };
  /** Each altitude's position, as fractions, for camp markers. */
  points: Array<{ x: number; y: number }>;
}

export interface RidgeScale {
  floor: number;
  top: number;
}

/** A scale fitted to one trek, for a large drawing whose camps are labelled with their altitudes. */
export function ownScale(alts: number[]): RidgeScale {
  const lo = Math.min(...alts);
  const hi = Math.max(...alts);
  const range = Math.max(hi - lo, 400);
  return { floor: lo - range * 0.2, top: hi + range * 0.05 };
}

/** Camp altitudes when the itinerary has them, otherwise a plain climb to the known summit. */
export function ridgeAltitudes(ridge: number[] | null | undefined, maxAltitudeM: number | null): number[] | null {
  if (ridge && ridge.length >= 2) return ridge;
  if (!maxAltitudeM) return null;
  return [0.62, 0.78, 1, 0.82, 0.62].map((f) => Math.round(maxAltitudeM * f));
}

/**
 * Smooth area and line paths through the altitudes, in a width x height box. The first and last
 * points run off the edges so the ridge reads as part of a range rather than a chart.
 */
export function ridgeShape(alts: number[], width: number, height: number, inset = 0.1, scale?: RidgeScale): RidgeShape {
  const floor = scale?.floor ?? RIDGE_FLOOR_M;
  const ceil = scale?.top ?? RIDGE_TOP_M;
  const y = (alt: number) => {
    const f = (Math.min(Math.max(alt, floor), ceil) - floor) / (ceil - floor);
    return height - f * height * 0.92;
  };
  const span = width * (1 - inset * 2);
  const step = span / Math.max(alts.length - 1, 1);
  const pts: Array<[number, number]> = alts.map((alt, i) => [width * inset + i * step, y(alt)]);
  const real = pts.map(([px, py]) => ({ x: px / width, y: py / height }));
  // The ends fall away a little but never reach the floor, which would read as a chart axis.
  pts.unshift([-width * 0.04, Math.min(height * 0.88, pts[0][1] + height * 0.16)]);
  pts.push([width * 1.04, Math.min(height * 0.88, pts[pts.length - 1][1] + height * 0.16)]);

  // Catmull-Rom through the points, converted to cubic Béziers; control points are clamped to the box.
  const clampY = (v: number) => Math.min(height, Math.max(0, v));
  let line = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, clampY(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, clampY(p2[1] - (p3[1] - p1[1]) / 6)];
    line += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const area = `${line} L${(width * 1.04).toFixed(1)},${height} L${(-width * 0.04).toFixed(1)},${height} Z`;

  const top = alts.indexOf(Math.max(...alts));
  return { area, line, summit: real[top], points: real };
}

/** One trek's ridge: a soft back range, the trek itself in sage, and a pine crest line. */
export function Ridge({ alts, className, id, scale }: { alts: number[]; className?: string; id: string; scale?: RidgeScale }) {
  const W = 300;
  const H = 100;
  const front = ridgeShape(alts, W, H, undefined, scale);
  const backFloor = scale?.floor ?? RIDGE_FLOOR_M;
  const back = ridgeShape([...alts].reverse().map((a) => a * 0.9 + backFloor * 0.1), W, H, 0.2, scale);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false" className={cn('block w-full', className)}>
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-sage)" />
          <stop offset="1" stopColor="var(--color-paper-2)" />
        </linearGradient>
      </defs>
      <path d={back.area} fill="var(--color-mist)" opacity="0.7" />
      <path d={front.area} fill={`url(#${id}-fill)`} />
      <path d={front.line} fill="none" stroke="var(--color-brand)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Layered ranges for the home hero, built from real treks: hazy at the back, page-coloured at the
 * front so the photo above melts into the page.
 */
export function RangeLayers({ layers, className }: { layers: number[][]; className?: string }) {
  const W = 1440;
  const H = 200;
  const fills = ['color-mix(in oklab, var(--color-mist) 55%, transparent)', 'color-mix(in oklab, var(--color-paper-2) 85%, transparent)', 'var(--color-paper)'];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false" className={cn('block w-full', className)}>
      {layers.slice(0, 3).map((alts, i) => (
        <path key={i} className="ridge-layer" d={ridgeShape(alts, W, H, 0.02).area} fill={fills[i + (3 - Math.min(layers.length, 3))]} />
      ))}
    </svg>
  );
}
