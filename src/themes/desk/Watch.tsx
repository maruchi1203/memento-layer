// A pocket watch with a skull on its face. It shows the real time.
import { memo } from "react";
import { LINE, SHADOW } from "./palette";

const GOLD = "#d3b269";
const GOLD_DARK = "#a4833f";
const HOURS = Array.from({ length: 12 }, (_, i) => i * 30);

type Props = { x: number; y: number; hours: number; minutes: number };

export const Watch = memo(function Watch({ x, y, hours, minutes }: Props) {
  return (
    <g transform={`translate(${x} ${y}) rotate(12)`} stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
      <circle cx={7} cy={10} r={101} fill={SHADOW} stroke="none" />
      <circle cy={-133} r={20} fill="none" strokeWidth={11} />
      <circle cy={-133} r={20} fill="none" stroke={GOLD} strokeWidth={7} />
      <rect x={-13} y={-120} width={26} height={24} rx={5} fill={GOLD} />
      <path d="M-6 -118 V-100 M0 -118 V-100 M6 -118 V-100" stroke={GOLD_DARK} strokeWidth={1.5} />
      <circle r={101} fill={GOLD} />
      <circle r={93} fill="none" stroke={GOLD_DARK} strokeWidth={1.5} />
      <circle r={85} fill="#fbf7ec" />
      {HOURS.map((deg) => (
        <path key={deg} d={deg % 90 ? "M0 -78 V-72" : "M0 -78 V-66"} transform={`rotate(${deg})`} strokeWidth={deg % 90 ? 2 : 4} />
      ))}
      <Skull />
      <path d="M0 9 V-38" strokeWidth={6} transform={`rotate(${(hours % 12) * 30 + minutes * 0.5})`} />
      <path d="M0 12 V-60" strokeWidth={3.5} transform={`rotate(${minutes * 6})`} />
      <circle r={5} fill={GOLD} />
    </g>
  );
});

function Skull() {
  return (
    <g transform="translate(0 -4) scale(0.72)" stroke="#8d8577" strokeWidth={2.5}>
      <path
        d="M0 -46 C27 -46 42 -28 41 -6 C41 6 34 12 27 15 L25 32 Q0 41 -25 32 L-27 15 C-34 12 -41 6 -41 -6 C-42 -28 -27 -46 0 -46 Z"
        fill="#e9e2d0"
      />
      <ellipse cx={-17} cy={-4} rx={11} ry={12} fill="#8d8577" stroke="none" />
      <ellipse cx={17} cy={-4} rx={11} ry={12} fill="#8d8577" stroke="none" />
      <path d="M0 8 L-5 17 H5 Z" fill="#8d8577" stroke="none" />
      <path d="M-13 24 V34 M-4.5 25 V36 M4.5 25 V36 M13 24 V34" fill="none" />
    </g>
  );
}
