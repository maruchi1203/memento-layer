// One row per year of life, 52 dots per row: one dot is one week.
// Rows follow birthdays, not calendar years, so row N is "the year you were N".
import { useEffect, useRef, useState } from "react";
import type { Memo } from "../lib/data";
import { COLS, birthdayMs, cellRange, gridPosition } from "../lib/grid";
import { memoRange } from "../lib/memo";

const COLOR = {
  lived: "rgba(232, 228, 220, 0.10)",
  left: "rgba(232, 228, 220, 0.62)",
  now: "#ff5a1f",
  label: "rgba(232, 228, 220, 0.35)",
};

type Props = { birth: Date; targetAge: number; now: Date; memos: Memo[] };

export function LifeGrid({ birth, targetAge, now, memos }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Follow the element's size, so resolution changes need no extra code.
  useEffect(() => {
    const el = canvas.current!;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || size.w === 0) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = size.w * dpr;
    el.height = size.h * dpr;
    const ctx = el.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size.w, size.h);

    const rows = targetAge;
    const labelW = 28;
    const decadeGap = 0.6; // extra space every 10 rows, in cells
    const cell = Math.min(
      (size.w - labelW) / COLS,
      size.h / (rows + Math.floor(rows / 10) * decadeGap),
    );
    const r = cell * 0.32;
    const { age, week, progress } = gridPosition(birth, now);
    // Memos without a period have no place on the grid.
    const ranges = memos.flatMap((m) => {
      const range = memoRange(m);
      return range ? [{ color: m.color, range }] : [];
    });

    ctx.font = `${Math.max(10, cell * 0.7)}px "Segoe UI", sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let row = 0; row < rows; row++) {
      const y = (row + Math.floor(row / 10) * decadeGap) * cell + cell / 2;
      if (row % 10 === 0) {
        ctx.fillStyle = COLOR.label;
        ctx.fillText(String(row), labelW - 8, y);
      }
      const rowStart = birthdayMs(birth, row);
      const rowEnd = birthdayMs(birth, row + 1);
      for (let col = 0; col < COLS; col++) {
        const x = labelW + col * cell + cell / 2;
        const [cs, ce] = cellRange(rowStart, rowEnd, col);
        // A dot belongs to the first memo that overlaps its week; earlier memos win.
        const memo = ranges.find(({ range: [ms, me] }) => ms < ce && me > cs);
        const isNow = row === age && col === week;
        const isLived = row < age || (row === age && col < week);
        ctx.beginPath();
        ctx.arc(x, y, isNow ? r * 1.25 : r, 0, Math.PI * 2);
        if (memo && !isNow) {
          // Spent memo weeks stay faintly tinted; the ones ahead are at full color.
          ctx.globalAlpha = isLived ? 0.3 : 0.95;
          ctx.fillStyle = memo.color;
        } else {
          ctx.fillStyle = isNow ? COLOR.now : isLived ? COLOR.lived : COLOR.left;
        }
        ctx.fill();
        ctx.globalAlpha = 1;
        if (isNow) {
          // This week burns down clockwise: the spent part goes dark.
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(
            x,
            y,
            r * 1.25,
            -Math.PI / 2,
            -Math.PI / 2 + progress * Math.PI * 2,
          );
          ctx.closePath();
          ctx.fillStyle = "rgba(11, 11, 12, 0.7)";
          ctx.fill();
        }
      }
    }
  }, [size, birth, targetAge, now, memos]);

  return (
    <canvas
      ref={canvas}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
