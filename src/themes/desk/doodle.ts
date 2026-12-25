// Hand-drawn shapes as SVG path strings. Plain TS so Node can run it.

/** Seeded random numbers: the same seed draws the same wobble, so a redraw never jumps. */
export function random(seed: number): () => number {
  let s = (Math.imul(seed, 2654435761) >>> 0) % 2147483646 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const n = (v: number) => v.toFixed(1);

/** A line that wavers a little on the way. */
export function stroke(x1: number, y1: number, x2: number, y2: number, rnd: () => number, waver = 2): string {
  let d = `M${n(x1)} ${n(y1)}`;
  for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    d += `L${n(x1 + (x2 - x1) * t)} ${n(y1 + (y2 - y1) * t + (rnd() - 0.5) * 2 * waver)}`;
  }
  return d;
}
