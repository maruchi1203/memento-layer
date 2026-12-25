// Things to write on: a sticky note and a spiral notebook. Children are placed inside.
import { LINE, PAPER, SHADOW } from "./palette";

type NoteProps = { x: number; y: number; size: number; tilt: number; color: string; shade: string; children: React.ReactNode };

/** HTML content, so long text wraps and shortens by itself. */
export function StickyNote({ x, y, size: s, tilt, color, shade, children }: NoteProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      {/* The shadow is wider at the bottom, where the paper lifts off the desk. */}
      <path d={`M4 6 H${s + 2} L${s + 9} ${s + 9} Q${s / 2} ${s + 2} 6 ${s + 13} Z`} fill={SHADOW} />
      <path d={`M0 0 H${s} V${s - 6} Q${s * 0.5} ${s + 3} 0 ${s} Z`} fill={color} />
      <rect width={s} height={s * 0.13} fill={shade} opacity={0.5} />
      <foreignObject width={s} height={s}>
        <div style={{ height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", padding: `${s * 0.16}px ${s * 0.09}px ${s * 0.05}px` }}>{children}</div>
      </foreignObject>
    </g>
  );
}

type NotebookProps = { x: number; y: number; w: number; h: number; tilt: number; children: React.ReactNode };

export function Notebook({ x, y, w, h, tilt, children }: NotebookProps) {
  const lines = [];
  for (let ly = 84; ly < h - 20; ly += 38) lines.push(`M0 ${ly}H${w}`);
  const loops = [];
  for (let lx = 34; lx < w - 20; lx += 34) loops.push(lx);
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect x={8} y={12} width={w} height={h} rx={8} fill={SHADOW} />
      <rect x={3} y={6} width={w} height={h} rx={8} fill="#ddd5c3" stroke={LINE} strokeWidth={1.5} />
      <rect width={w} height={h} rx={8} fill={PAPER} stroke={LINE} strokeWidth={1.5} />
      <path d={lines.join("")} stroke="#cfdbe0" strokeWidth={1.5} />
      {loops.map((lx) => (
        <g key={lx}>
          <circle cx={lx} cy={20} r={5} fill="#6e5a49" />
          <path d={`M${lx} 20 C${lx - 9} 4 ${lx - 7} -15 ${lx + 1} -13 C${lx + 7} -11 ${lx + 5} 4 ${lx + 1} 14`} fill="none" stroke="#5a5753" strokeWidth={3.5} strokeLinecap="round" />
        </g>
      ))}
      {children}
    </g>
  );
}
