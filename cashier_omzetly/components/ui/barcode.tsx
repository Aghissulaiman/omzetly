"use client";

import { useMemo } from "react";

// Code39 patterns (n = narrow, w = wide). Supports 0-9 A-Z - . space $ / + %
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn",
  A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw",
  E: "wnnnwwnnn", F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn",
  I: "nnwnnwwnn", J: "nnnnwwwnn", K: "wnnnnnnww", L: "nnwnnnnww",
  M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn", P: "nnwnwnnwn",
  Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn",
  U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw",
  Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn",
  $: "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};

/** Code39 hanya mendukung subset karakter ini; karakter lain akan dilewati. */
export function barcodeSafeValue(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, "");
}

function encodeCode39(value: string): string[] {
  const normalized = `*${value.toUpperCase()}*`;
  const bars: string[] = [];
  for (const ch of normalized) {
    const pattern = CODE39[ch];
    if (!pattern) continue;
    // pattern alternates bar/space starting with bar (9 elements)
    for (let i = 0; i < pattern.length; i++) {
      const isBar = i % 2 === 0;
      const wide = pattern[i] === "w";
      bars.push((isBar ? "b" : "s") + (wide ? "2" : "1"));
    }
    // inter-character gap (narrow space)
    bars.push("s1");
  }
  return bars;
}

export function BarcodeSvg({
  value,
  height = 56,
  className,
  id,
}: {
  value: string;
  height?: number;
  className?: string;
  id?: string;
}) {
  const normalized = barcodeSafeValue(value);
  const { width, rects } = useMemo(() => {
    const bars = encodeCode39(normalized);
    const narrow = 1.4;
    let x = 10;
    const out: Array<{ x: number; w: number }> = [];
    for (const bar of bars) {
      const w = (bar[1] === "2" ? 3 : 1) * narrow;
      if (bar[0] === "b") out.push({ x, w });
      x += w;
    }
    return { width: Math.max(120, Math.ceil(x + 10)), rects: out };
  }, [normalized]);

  if (!normalized) return null;

  return (
    <svg
      id={id}
      viewBox={`0 0 ${width} ${height + 18}`}
      width="100%"
      height={height + 18}
      role="img"
      aria-label={`Barcode ${normalized}`}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      style={{ maxWidth: "100%", display: "block" }}
    >
      <rect x="0" y="0" width={width} height={height + 18} fill="white" />
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={6} width={r.w} height={height} fill="#0f172a" />
      ))}
      <text
        x={width / 2}
        y={height + 16}
        textAnchor="middle"
        fontSize="9"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fill="#334155"
      >
        {normalized}
      </text>
    </svg>
  );
}
