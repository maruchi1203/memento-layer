// The desk and the few things around the paper. Coordinates are in the scene's 1672 x 941 units.
// Things at the edge are drawn whole, past the frame, so a wider screen shows more of them
// instead of a cut.
import { memo } from "react";
import { LINE, SHADOW } from "./palette";
import { Wood } from "./Wood";

/** Never changes, so memo keeps the clock from re-rendering it. */
export const Desk = memo(function Desk() {
  return (
    <g stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
      <Wood />
      <Mug />
      <Pencil />
    </g>
  );
});

function Mug() {
  return (
    <g transform="translate(1585 95)">
      <circle cx={7} cy={10} r={104} fill={SHADOW} stroke="none" />
      <path d="M-84 42 C-150 62 -158 122 -112 128 C-78 132 -58 104 -44 82" fill="none" strokeWidth={24} />
      <path d="M-84 42 C-150 62 -158 122 -112 128 C-78 132 -58 104 -44 82" fill="none" stroke="#5f7f86" strokeWidth={20} />
      <circle r={104} fill="#6f929a" />
      <circle r={90} fill="#5f7f86" />
      <circle r={86} fill="#3a251b" />
      <path d="M-56 48 A74 74 0 0 0 40 62" fill="none" stroke="#553a2c" strokeWidth={7} />
    </g>
  );
}

function Pencil() {
  return (
    <g transform="translate(700 850) rotate(-4)">
      <path d="M6 8 L48 22 H420 V-4 H48 Z" fill={SHADOW} stroke="none" />
      <path d="M0 0 L44 -13 V13 Z" fill="#e8cfa4" />
      <path d="M0 0 L15 -4.5 V4.5 Z" fill={LINE} />
      <path d="M44 -13 Q52 -9 44 -4.5 Q52 0 44 4.5 Q52 9 44 13 H372 V-13 Z" fill="#c4553d" />
      <path d="M48 -4.5 H372 M48 4.5 H372" stroke="#9c3f2b" strokeWidth={1.5} />
      <rect x={372} y={-14} width={26} height={28} fill="#c9c6c0" />
      <path d="M380 -14 V14 M390 -14 V14" stroke="#8f8c86" strokeWidth={1.5} />
      <path d="M398 -13 H416 Q426 -13 426 0 Q426 13 416 13 H398 Z" fill="#e39a94" />
    </g>
  );
}
