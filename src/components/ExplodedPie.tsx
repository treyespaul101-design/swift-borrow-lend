import { useState } from "react";
import { peso } from "@/lib/format";

export const SLICE_COLORS = ["#4FC3C7", "#FFB22E", "#D63A84", "#9DB82C", "#7C6CF0"];
const R = 78;

const point = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r];

function wedge(from: number, to: number) {
  const [x1, y1] = point(from, R);
  const [x2, y2] = point(to, R);
  return `M0 0 L${x1} ${y1} A${R} ${R} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`;
}

/** 3D-style pie with separated slices that pop out on hover, focus or tap. */
export function ExplodedPie({ data }: { data: { name: string; value: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  let angle = -Math.PI / 2;

  return (
    <svg viewBox="-104 -104 208 212" className="exploded-pie h-full w-full overflow-visible" role="img"
      aria-label={data.map((d) => `${d.name} ${peso(d.value)}`).join(", ")}>
      {data.map((d, i) => {
        if (d.value <= 0 || total <= 0) return null;
        const sweep = Math.min((d.value / total) * Math.PI * 2, Math.PI * 2 - 0.001);
        const from = angle;
        angle += sweep;
        const out = active === i ? 16 : 7;
        const [dx, dy] = point(from + sweep / 2, out);
        const path = wedge(from, from + sweep);
        const color = SLICE_COLORS[i % SLICE_COLORS.length];
        return (
          <g key={d.name} className="slice" tabIndex={0}
            style={{ transform: `translate(${dx}px, ${dy}px) scale(${active === i ? 1.05 : 1})`, animationDelay: `${i * 90}ms` }}
            onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}>
            <title>{`${d.name}: ${peso(d.value)}`}</title>
            {/* stacked copies make the thickness */}
            {[7, 5.5, 4, 2.5, 1].map((depth) => (
              <path key={depth} d={path} transform={`translate(0 ${depth})`} fill={color} style={{ filter: "brightness(0.65)" }} />
            ))}
            <path d={path} fill={color} />
            <path d={path} fill="url(#pie-shine)" />
          </g>
        );
      })}
      <defs>
        <linearGradient id="pie-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
