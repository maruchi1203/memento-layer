// Seven people from crawling to walking with a cane, built from thick strokes.
// Each one faces right and stands on y = 0, with x = 0 under the hips.

/** An SVG path and how thick to draw it. Closed shapes are filled as well. */
export type Part = { d: string; w: number };
type Point = [number, number];

const line = (points: Point[], w: number): Part => ({ d: "M" + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L"), w });
const shape = (points: Point[], w: number): Part => ({ d: line(points, w).d + "Z", w });
const circle = (x: number, y: number, r: number): Part => ({
  d: `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
  w: 1,
});

type Body = {
  height: number;
  head: number;
  /** Limb thickness. */
  limb: number;
  /** Body width at the shoulders. */
  width: number;
  /** How far each foot is from the hips. */
  stride: number;
  /** How far the hands swing. */
  swing: number;
  /** Forward lean of the back: 0 is upright. */
  lean: number;
};

/** The joints everything else hangs on, so a bag or a cane can be placed by them. */
function joints(b: Body) {
  const hipY = -b.height * 0.47;
  const back = b.height * 0.5 - b.head * 2;
  const shoulder: Point = [b.lean * back, hipY - back];
  const head: Point = [shoulder[0] + b.head * (0.15 + b.lean), shoulder[1] - b.head * 1.05];
  const arm = b.height * 0.36;
  const frontHand: Point = [shoulder[0] + b.swing, shoulder[1] + arm * 0.92];
  const backHand: Point = [shoulder[0] - b.swing, shoulder[1] + arm * 0.95];
  return { hipY, shoulder, head, arm, frontHand, backHand };
}

function walker(b: Body): Part[] {
  const { hipY, shoulder: [sx, sy], head, arm, frontHand, backHand } = joints(b);
  const half = b.width / 2;
  const round = b.limb * 0.6;
  const ankle = -b.limb * 0.55;
  return [
    line([[-half * 0.25, hipY], [-b.stride * 0.3, hipY * 0.5], [-b.stride, ankle - 3], [-b.stride + b.limb * 1.1, ankle + 1]], b.limb),
    line([[half * 0.25, hipY], [b.stride * 0.72, hipY * 0.52], [b.stride, ankle], [b.stride + b.limb * 1.3, ankle + 1]], b.limb),
    shape([[sx - half + round / 2, sy + round], [sx + half - round / 2, sy + round], [half * 0.72, hipY + 2], [-half * 0.8, hipY + 2]], round),
    line([[sx - half * 0.55, sy + round], [sx - b.swing * 0.75, sy + arm * 0.5], backHand], b.limb * 0.78),
    line([[sx + half * 0.55, sy + round], [sx + b.swing * 0.45, sy + arm * 0.52], frontHand], b.limb * 0.78),
    line([[sx, sy + 4], [head[0] - 1, head[1]]], b.limb),
    circle(head[0], head[1], b.head),
  ];
}

const BABY: Part[] = [
  line([[-22, -26], [-12, -7], [-34, -6]], 13),
  line([[14, -28], [12, -6], [18, -5]], 10),
  line([[18, -29], [27, -7], [33, -6]], 10),
  line([[-20, -29], [14, -33]], 25),
  circle(33, -47, 16),
  line([[33, -64], [38, -67]], 3),
];

function toddler(): Part[] {
  const b: Body = { height: 104, head: 19, limb: 14, width: 32, stride: 12, swing: 24, lean: 0.05 };
  const { shoulder: [x, y], head } = joints(b);
  // Arms out for balance instead of swinging.
  const parts = walker(b).filter((_, i) => i !== 3 && i !== 4);
  return [...parts, line([[x + 6, y + 10], [x + 30, y + 6]], 11), line([[x - 6, y + 10], [x - 25, y + 17]], 11), line([[head[0] - 2, head[1] - 18], [head[0] + 4, head[1] - 24]], 4)];
}

function child(): Part[] {
  const b: Body = { height: 146, head: 19, limb: 13, width: 32, stride: 21, swing: 19, lean: 0.04 };
  const { shoulder: [x, y], head } = joints(b);
  const bag = shape([[x - 34, y + 9], [x - 15, y + 5], [x - 13, y + 45], [x - 34, y + 45]], 7);
  const cap = line([[head[0] + 8, head[1] - 9], [head[0] + 28, head[1] - 7]], 6);
  return [bag, ...walker(b), cap];
}

function student(): Part[] {
  const b: Body = { height: 190, head: 18, limb: 13, width: 34, stride: 27, swing: 22, lean: 0.03 };
  const { hipY, head: [x, y] } = joints(b);
  const skirt = shape([[-13, hipY - 14], [13, hipY - 14], [25, hipY + 30], [-25, hipY + 30]], 5);
  const ponytail = line([[x - 13, y - 9], [x - 28, y - 3], [x - 32, y + 17]], 9);
  return [...walker(b), skirt, ponytail];
}

const adult = (): Part[] => walker({ height: 226, head: 18, limb: 16, width: 46, stride: 34, swing: 29, lean: 0.03 });

function worker(): Part[] {
  const b: Body = { height: 222, head: 19, limb: 17, width: 54, stride: 29, swing: 21, lean: 0.05 };
  const { frontHand: [x, y] } = joints(b);
  const handle = line([[x - 8, y + 12], [x - 6, y + 4], [x + 8, y + 4], [x + 10, y + 12]], 4);
  const briefcase = shape([[x - 24, y + 14], [x + 26, y + 14], [x + 26, y + 44], [x - 24, y + 44]], 6);
  return [...walker(b), handle, briefcase];
}

function elder(): Part[] {
  const b: Body = { height: 196, head: 18, limb: 14, width: 42, stride: 17, swing: 25, lean: 0.38 };
  const { frontHand: [x, y] } = joints(b);
  const cane = line([[x - 9, y - 6], [x + 3, y - 11], [x + 10, y - 3], [x + 16, -2]], 5);
  return [...walker(b), cane];
}

/** In order of age, with where each one stands. */
export const PEOPLE: { x: number; parts: Part[] }[] = [
  { x: 40, parts: BABY },
  { x: 124, parts: toddler() },
  { x: 214, parts: child() },
  { x: 312, parts: student() },
  { x: 418, parts: adult() },
  { x: 532, parts: worker() },
  { x: 644, parts: elder() },
];
export const PEOPLE_WIDTH = 725;
