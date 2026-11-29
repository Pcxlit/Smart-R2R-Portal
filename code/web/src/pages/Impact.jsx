import { useState } from "react";
import { ErrorBox, Loading, PageHead } from "../components/ui.jsx";
import { useApi, useReveal } from "../lib/hooks.js";

function monthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

/** Bar chart of repairs per month, with hover readout. */
function MonthlyChart({ data }) {
  const [hover, setHover] = useState(null);
  if (!data.length) return <p className="small faint">No completed repairs yet.</p>;
  const W = 640, H = 220, pad = { l: 34, r: 8, t: 16, b: 28 };
  const max = Math.max(...data.map((d) => d.repairs), 1);
  const step = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(46, step * 0.6);
  const y = (v) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  const ticks = Array.from(new Set([0, Math.ceil(max / 2), max]));
  return (
    <div style={{ position: "relative" }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Repairs completed per month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line-soft)" />
            <text x={pad.l - 8} y={y(t) + 3} textAnchor="end">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * step + (step - bw) / 2;
          const on = hover === i;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
              <rect x={x} y={y(d.repairs)} width={bw} height={H - pad.b - y(d.repairs)} rx="2"
                fill={on ? "var(--lime-hover)" : "var(--lime)"} opacity={hover === null || on ? 1 : 0.45} />
              <text x={x + bw / 2} y={H - 10} textAnchor="middle">{monthLabel(d.month)}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="card card-tight mono xs" style={{ position: "absolute", top: 0, right: 0, pointerEvents: "none" }}>
          {monthLabel(data[hover].month)} | <span className="lime">{data[hover].repairs} repairs</span> | {data[hover].ewaste_kg} kg
        </div>
      )}
    </div>
  );
}

export default function Impact() {
  const { data, error, loading, reload } = useApi("/api/impact");
  useReveal([data]);
  return (
    <div className="wrap page">
      <PageHead title="Sustainability Dashboard">
        Repairs completed through the platform and the estimated e-waste saved.
      </PageHead>
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      {data && (
        <div className="stack-lg">
          <div className="tiles reveal">
            <div className="tile tile-lime"><div className="tile-value">{data.repairs_completed}</div><div className="tile-label">repairs completed</div></div>
            <div className="tile tile-lime"><div className="tile-value">{data.ewaste_diverted_kg}<small>kg</small></div><div className="tile-label">e-waste kept out of landfill</div></div>
            <div className="tile"><div className="tile-value">{data.open_requests}</div><div className="tile-label">repairs in progress</div></div>
            <div className="tile"><div className="tile-value">{data.verified_shops}</div><div className="tile-label">verified shops</div></div>
            <div className="tile"><div className="tile-value">{data.guides_available}</div><div className="tile-label">repair guides</div></div>
          </div>
          <div className="split">
            <div className="card reveal">
              <div className="card-head"><span className="card-title">Repairs per month</span><span className="xs faint">Completed</span></div>
              <MonthlyChart data={data.by_month} />
            </div>
            <div className="card reveal">
              <div className="card-head"><span className="card-title">By repair type</span></div>
              <div className="stack-sm">
                {data.by_fault.length === 0 && <p className="small faint">No data yet.</p>}
                {data.by_fault.map((f) => (
                  <div className="bar-row" key={f.fault_category} style={{ gridTemplateColumns: "130px 1fr 30px" }}>
                    <span className="label">{f.label}</span>
                    <div className="bar"><i style={{ width: `${(f.repairs / data.by_fault[0].repairs) * 100}%` }} /></div>
                    <span className="val">{f.repairs}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="log reveal">
            <div className="log-line"><span className="log-code done">How</span><span className="log-msg">A repair counts once the shop marks it <strong>Completed</strong> (owner collected the device). Each one is logged at <strong>{data.kg_per_repair_assumption} kg</strong> of e-waste avoided, the typical weight of a laptop.</span></div>
            <div className="log-line"><span className="log-code">Why</span><span className="log-msg">The world generated <strong>62 million tonnes</strong> of e-waste in 2022, and only 22% was properly collected and recycled (UN Global E-waste Monitor 2024).</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
