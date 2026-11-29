import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ExplodedLaptop from "../components/ExplodedLaptop.jsx";
import { api } from "../lib/api.js";
import { useReveal } from "../lib/hooks.js";

function useSystemStatus() {
  const [s, setS] = useState({ api: "checking", rag: "checking", impact: null });
  useEffect(() => {
    api("/api/health", { params: { check_rag: true } })
      .then((h) => setS((x) => ({ ...x, api: "ok", rag: h.rag === "reachable" ? "ok" : "down" })))
      .catch(() => setS((x) => ({ ...x, api: "down", rag: "unknown" })));
    api("/api/impact").then((impact) => setS((x) => ({ ...x, impact }))).catch(() => {});
  }, []);
  return s;
}

function StatusRow({ state, children }) {
  const cls = state === "ok" ? "pulse-live" : state === "down" ? "pulse-off" : "pulse-amber";
  return <span className="status-strip-row"><i className={`pulse ${cls}`} />{children}</span>;
}

const CALLOUTS = [
  { file: "hinge.md", q: "hinge is loose and creaking", line: [144, 54, 58, 24], box: [10, 8, 96] },
  { file: "battery.md", q: "battery drains fast and looks swollen", line: [224, 174, 296, 224], box: [249, 209, 98] },
  { file: "keyboard.md", q: "some keyboard keys stopped working", line: [184, 170, 184, 242], box: [130, 242, 108] },
];

function HeroDiagram() {
  const navigate = useNavigate();
  return (
    <svg className="device-diagram" viewBox="0 0 360 300" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Laptop with clickable repair guides">
      <defs>
        <clipPath id="screenClip"><rect x="126" y="66" width="116" height="71" rx="3" /></clipPath>
      </defs>
      <g>
        <rect x="114" y="54" width="140" height="95" rx="6" fill="#0A0C09" stroke="rgba(198,241,53,0.3)" strokeWidth="1.5" />
        <rect x="126" y="66" width="116" height="71" rx="3" fill="#14170F" />
        <rect className="scan-line" x="126" y="66" width="116" height="3" fill="#C6F135" clipPath="url(#screenClip)" />
        <polygon points="89,150 279,150 294,180 74,180" fill="#0A0C09" stroke="rgba(198,241,53,0.3)" strokeWidth="1.5" />
        <rect x="114" y="156" width="140" height="14" rx="2" fill="rgba(198,241,53,0.1)" />
      </g>
      {CALLOUTS.map((c) => {
        const [x1, y1, x2, y2] = c.line;
        const [bx, by, bw] = c.box;
        const go = () => navigate(`/assist?q=${encodeURIComponent(c.q)}`);
        return (
          <g key={c.file} className="callout" role="link" tabIndex={0} aria-label={`Ask about: ${c.q}`}
            onClick={go} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go())}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#C6F135" strokeWidth="1.5" strokeDasharray="2 4" opacity="0.55" />
            <circle cx={x1} cy={y1} r="4" fill="#C6F135" />
            <rect x={bx} y={by} width={bw} height="28" rx="3" fill="#0A0C09" stroke="rgba(198,241,53,0.5)" strokeWidth="1.2" />
            <text x={bx + bw / 2} y={by + 18} textAnchor="middle" fill="#EDEFE4" fontFamily="IBM Plex Mono, monospace" fontSize="12" fontWeight="500">{c.file}</text>
          </g>
        );
      })}
    </svg>
  );
}

const FLOW = [
  ["Describe the problem", "Tell the assistant what is wrong with your laptop. It searches our repair guides and gives you an answer."],
  ["Check repairability", "See how easy your laptop model is to repair and which parts are available."],
  ["Choose a shop", "Compare verified repair shops by price, rating and distance."],
  ["Track your repair", "Get a tracking ID and see status updates from the shop until the repair is done."],
];

export default function Home() {
  const status = useSystemStatus();
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  useReveal([status.impact]);
  const impact = status.impact;

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="hero-text">
          <p className="course-tag">UCS503P Course Project</p>
          <h1>Right to repair,<br /><span>made searchable.</span></h1>
          <p className="hero-sub">
            Smart R2R Portal helps device owners and repair shops navigate laptop repairs, combining a
            retrieval-augmented repair assistant with a verified shop directory and end-to-end repair tracking.
          </p>
          <form className="prompt hero-prompt" onSubmit={(e) => { e.preventDefault(); navigate(`/assist?q=${encodeURIComponent(q || "battery drains fast")}`); }}>
            <span className="prompt-sigil" aria-hidden="true">&gt;</span>
            <label htmlFor="heroQ" className="sr-only">Describe your laptop problem</label>
            <input id="heroQ" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. hinge is loose, battery is swollen..." autoComplete="off" />
            <button className="btn btn-primary btn-sm" type="submit">Ask</button>
          </form>
          <div className="hero-actions">
            <Link to="/shops" className="btn btn-outline">Find a verified shop</Link>
            <a href="#explore" className="btn btn-ghost">Explore parts</a>
          </div>
        </div>

        <div className="hero-panel">
          <div className="hero-panel-inner">
            <div className="status-strip" aria-label="System status">
              <StatusRow state={status.rag}>Repair assistant: {status.rag === "ok" ? "online" : status.rag === "checking" ? "checking..." : "offline"}</StatusRow>
              <StatusRow state={status.api}>Shop directory &amp; tracking: {status.api === "ok" ? "live" : status.api === "checking" ? "checking..." : "offline"}</StatusRow>
              <StatusRow state={impact ? "ok" : "checking"}>{impact ? `${impact.guides_available} repair guides available` : "Loading guides..."}</StatusRow>
            </div>
            <HeroDiagram />
          </div>
        </div>
      </section>

      {/* Numbers */}
      <section className="section section-dark">
        <div className="wrap">
          <div className="section-head reveal">
            <h2>Our Impact</h2>
            <p>These numbers update automatically as repairs are completed. <Link to="/impact" className="lime">View full dashboard</Link></p>
          </div>
          <div className="tiles reveal">
            <div className="tile tile-lime"><div className="tile-value">{impact?.repairs_completed ?? "-"}</div><div className="tile-label">repairs completed</div></div>
            <div className="tile"><div className="tile-value">{impact?.ewaste_diverted_kg ?? "-"}<small>kg</small></div><div className="tile-label">e-waste avoided</div></div>
            <div className="tile"><div className="tile-value">{impact?.verified_shops ?? "-"}</div><div className="tile-label">verified shops</div></div>
            <div className="tile"><div className="tile-value">{impact?.devices_profiled ?? "-"}</div><div className="tile-label">devices profiled</div></div>
          </div>
        </div>
      </section>

      {/* Exploded View */}
      <section className="section" id="explore">
        <div className="wrap">
          <div className="section-head reveal">
            <h2>Explore Laptop Parts</h2>
            <p>Click on any part of the laptop to see repair guides, shops that fix it and the starting price.</p>
          </div>
          <ExplodedLaptop />
        </div>
      </section>

      {/* Flow */}
      <section className="section section-dark">
        <div className="wrap">
          <div className="section-head reveal">
            <h2>How It Works</h2>
          </div>
          <div className="stepper">
            <div className="stepper-track" />
            {FLOW.map(([title, text], i) => (
              <div className="stepper-item reveal" key={title} style={{ transitionDelay: `${i * 80}ms` }}>
                <span className="stepper-dot">{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For Shops */}
      <section className="section">
        <div className="wrap">
          <div className="card card-cut card-accent cta reveal">
            <div>
              <h2 style={{ fontSize: "1.4rem", margin: "0 0 8px" }}>Own a repair shop?</h2>
              <p className="muted">Register your shop to list your services and prices, receive repair requests and manage your parts inventory.</p>
            </div>
            <div className="row">
              <Link to="/register?role=shop_staff" className="btn btn-primary">Register your shop</Link>
              <Link to="/track" className="btn btn-outline">Track a repair</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
