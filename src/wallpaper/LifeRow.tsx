// A life from crawling to the cane, inked in from the left like a loading bar.
import { memo } from "react";
import { random, stroke } from "./desk/doodle";
import { INK, PAPER, RED_PEN } from "./desk/palette";
import { PEOPLE, PEOPLE_WIDTH } from "./desk/people";

const TOP = -260;
const GROUND = stroke(-10, 4, PEOPLE_WIDTH + 10, 4, random(9), 1.5);

/** `percent` in tenths, so this redraws every few weeks, not every second. */
export const LifeRow = memo(function LifeRow({ percent }: { percent: number }) {
  const edge = (percent / 100) * PEOPLE_WIDTH;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <clipPath id="lived">
        {/* A slightly slanted edge, as if the pen stopped there. */}
        <path d={`M-20 ${TOP}H${edge + 5}L${edge - 5} 12H-20Z`} />
      </clipPath>
      {/* Thick ink with thinner paper on top leaves one outline around the whole person. */}
      <People color={INK} grow={3.5} />
      <People color={PAPER} grow={0} />
      <g clipPath="url(#lived)">
        <People color={INK} grow={3.5} />
      </g>
      <path d={GROUND} fill="none" stroke={INK} strokeWidth={2.5} />
      <g stroke={RED_PEN} fill="none" strokeWidth={3}>
        <path d={stroke(edge, 12, edge, 34, random(4), 0)} />
        <path d={`M${edge - 7} 20L${edge} 11L${edge + 7} 20`} />
      </g>
      <text x={edge} y={66} fontSize={40} fill={RED_PEN} textAnchor="middle">{Math.floor(percent)}%</text>
    </g>
  );
});

function People({ color, grow }: { color: string; grow: number }) {
  return (
    <g stroke={color}>
      {PEOPLE.map((person) => (
        <g key={person.x} transform={`translate(${person.x} 0)`}>
          {person.parts.map((part, i) => (
            <path key={i} d={part.d} strokeWidth={part.w + grow} fill={part.d.endsWith("Z") ? color : "none"} />
          ))}
        </g>
      ))}
    </g>
  );
}
