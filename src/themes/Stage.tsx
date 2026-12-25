// The canvas a theme draws on: an SVG that covers the screen, with coordinates of your choice.
type Props = {
  /** Size of the drawing in its own units. Use 16:9, the most common screen shape. */
  width: number;
  height: number;
  /** Fills whatever the drawing leaves empty. */
  background: string;
  color: string;
  fontFamily: string;
  children: React.ReactNode;
};

/** The whole drawing always fits. On other screen shapes, things drawn past the edge show up. */
export function Stage({ width, height, background, color, fontFamily, children }: Props) {
  return (
    <main style={{ height: "100vh", background, color }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ display: "block", overflow: "visible", fontFamily }}>
        {children}
      </svg>
    </main>
  );
}
