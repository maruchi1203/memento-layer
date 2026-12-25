// Wood grain: long tapered streaks and a few knots, scattered by seeded random numbers.
import { random } from "./doodle";

// Wider and taller than the 1672 x 941 scene, to fill screens of other shapes.
const AREA = { x: -900, y: -700, w: 3472, h: 2341 };

/** A flat lens whose edges wave; `lift` bends it so the streaks don't look ruled. */
function streak(x: number, y: number, len: number, thick: number, lift: number): string {
  const mid = x + len / 2;
  return (
    `M${x} ${y}` +
    `C${x + len * 0.2} ${y - thick + lift} ${mid - len * 0.1} ${y - thick * 0.4 - lift} ${mid} ${y - thick * 0.6}` +
    `S${x + len * 0.85} ${y - thick - lift} ${x + len} ${y + lift}` +
    `C${x + len * 0.8} ${y + thick * 0.2 + lift} ${mid + len * 0.12} ${y + thick * 0.7} ${mid} ${y + thick * 0.4}` +
    `S${x + len * 0.15} ${y + thick * 0.5 - lift} ${x} ${y}Z`
  );
}

const GRAIN = (() => {
  const rnd = random(11);
  let d = "";
  // Rows with a jitter, not pure chance, so no large patch stays empty.
  for (let y = AREA.y; y < AREA.y + AREA.h; y += 46) {
    for (let x = AREA.x + rnd() * 300 - 300; x < AREA.x + AREA.w; ) {
      const len = 240 + rnd() * 620;
      d += streak(Math.round(x), Math.round(y + rnd() * 24), Math.round(len), 4 + rnd() * 11, (rnd() - 0.5) * 16);
      x += len * (0.7 + rnd() * 0.9);
    }
  }
  return d;
})();

/** Pointed at both ends and a little heavier on the left. */
const lens = (w: number, h: number) =>
  `M${-w} 0C${-w * 0.7} ${-h * 1.3} ${w * 0.2} ${-h * 1.2} ${w} ${-h * 0.2}C${w * 0.3} ${h * 1.1} ${-w * 0.6} ${h * 1.4} ${-w} 0Z`;

const KNOTS = [
  { x: 690, y: 233, w: 170, h: 24 },
  { x: 1130, y: 455, w: 150, h: 34 },
  { x: 930, y: 832, w: 210, h: 40 },
  { x: 90, y: 760, w: 190, h: 30 },
  { x: 1560, y: 730, w: 160, h: 30 },
];

export function Wood() {
  return (
    <g stroke="none">
      <rect x={AREA.x} y={AREA.y} width={AREA.w} height={AREA.h} fill="#c3a383" />
      <path d={GRAIN} fill="#b89675" opacity={0.6} />
      {KNOTS.map((k) => (
        <g key={k.x} transform={`translate(${k.x} ${k.y})`}>
          <path d={lens(k.w, k.h)} fill="#ba9878" />
          <path d={lens(k.w * 0.8, k.h * 0.66)} fill="#c3a383" />
          <path d={lens(k.w * 0.4, k.h * 0.3)} fill="#ba9878" />
        </g>
      ))}
    </g>
  );
}
