"use client";
import { useId } from "react";
export type Datum = { label: string; value: number };
export function Chart({
  title,
  unit,
  points,
  line = false,
}: {
  title: string;
  unit: string;
  points: Datum[];
  line?: boolean;
}) {
  const gradient = useId();
  const w = 560,
    h = 210,
    pad = 35,
    max = Math.max(1, ...points.map((p) => p.value));
  const x = (i: number) =>
      pad + ((i + 0.5) * (w - 2 * pad)) / Math.max(1, points.length),
    y = (v: number) => h - pad - (v / max) * (h - 2 * pad);
  const trace = line
    ? points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join(" ")
    : "";
  return (
    <section className="card chart-card">
      <div className="section-heading">
        <h2>{title}</h2>
        <span className="muted">{unit}</span>
      </div>
      {!points.length ? (
        <p className="empty-note">Your verified activities will appear here.</p>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            role="img"
            aria-label={`${title}, ${unit}`}
          >
            <path
              d={`M${pad} ${pad} V${h - pad} H${w - pad}`}
              fill="none"
              stroke="var(--pc-border)"
            />
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <path
                  d={`M${pad} ${y(max * f)} H${w - pad}`}
                  stroke="var(--pc-border)"
                  strokeDasharray="4 4"
                />
                <text x="2" y={y(max * f) + 4} fontSize="10" fill="var(--pc-muted)">
                  {(max * f).toFixed(1)}
                </text>
              </g>
            ))}
            {line && (
              <>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--pc-lime)" stopOpacity=".38" />
                    <stop offset="1" stopColor="var(--pc-lime)" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <path d={`${trace} L${x(points.length - 1)} ${y(0)} H${x(0)} Z`} fill={`url(#${gradient})`} />
                <path d={trace} fill="none" stroke="var(--pc-lime)" strokeWidth="2.5" strokeLinejoin="round" />
              </>
            )}
            {points.map((p, i) => (
              <g key={i}>
                {line ? (
                  <circle cx={x(i)} cy={y(p.value)} r="4" fill="var(--pc-lime)">
                    <title>{`${p.label}: ${p.value.toFixed(2)} ${unit}`}</title>
                  </circle>
                ) : (
                  <rect
                    x={x(i) - Math.min(28, (w - 2 * pad) / points.length / 3)}
                    y={y(p.value)}
                    width={Math.min(56, (w - 2 * pad) / points.length / 1.5)}
                    height={h - pad - y(p.value)}
                    rx="5"
                    fill="var(--pc-lime)"
                  >
                    <title>{`${p.label}: ${p.value.toFixed(2)} ${unit}`}</title>
                  </rect>
                )}
                <text
                  x={x(i)}
                  y={h - 12}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--pc-muted)"
                >
                  {points.length <= 8 || i % Math.ceil(points.length / 6) === 0 ? p.label.slice(5) : ""}
                </text>
              </g>
            ))}
          </svg>
          <details>
            <summary>View chart data</summary>
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>{unit}</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={i}>
                    <td>{p.label}</td>
                    <td>{p.value.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
