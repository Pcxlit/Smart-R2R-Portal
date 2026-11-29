import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { inr } from "../lib/format.js";
import { PARTS } from "./parts.js";

// Exploded view of a laptop drawn with SVG.
// Each layer is a flat plate drawn at an angle (oblique projection). When
// exploded the layers move apart. Clicking a part shows its details on the right.

const X0 = 40;      // front-left corner of every plate
const Y0 = 440;
const W = 300;      // plate width
const DX = 118;     // depth vector (oblique projection)
const DY = -68;
const GAP_ASSEMBLED = 9;
const GAP_EXPLODED = 74;
const LABEL_X = 492;

const proj = (u, v) => [X0 + u * W + v * DX, Y0 + v * DY];
const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function quad(u0, u1, v0, v1) {
  return pts([proj(u0, v0), proj(u1, v0), proj(u1, v1), proj(u0, v1)]);
}
function frontFace(u0, u1, v0, t) {
  const [a, b] = [proj(u0, v0), proj(u1, v0)];
  return pts([a, b, [b[0], b[1] + t], [a[0], a[1] + t]]);
}
function sideFace(u1, v0, v1, t) {
  const [a, b] = [proj(u1, v0), proj(u1, v1)];
  return pts([a, b, [b[0], b[1] + t], [a[0], a[1] + t]]);
}
function ellipse(cu, cv, r, n = 28) {
  const rv = (r * W) / 190; // keep it round on the plate
  return pts(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return proj(cu + r * Math.cos(a), cv + rv * Math.sin(a) * 0.5);
  }));
}

// Bottom to top.
const LAYERS = [
  { id: "case", part: "case", t: 12, inset: [0, 1, 0, 1], label: "Bottom case" },
  { id: "battery", part: "battery", t: 7, inset: [0.14, 0.86, 0.06, 0.44], label: "Battery" },
  { id: "board", part: "board", t: 4, inset: [0.03, 0.97, 0.47, 0.97], label: "Motherboard" },
  { id: "deck", part: "keyboard", t: 7, inset: [0, 1, 0, 1], label: "Keyboard deck" },
  { id: "hinge", part: null, t: 0, inset: null, label: "Hinges" },
  { id: "display", part: "display", t: 6, inset: [0, 1, 0, 1], label: "Display" },
];

function Part({ id, active, onHover, onSelect, children, className = "" }) {
  const p = PARTS[id];
  return (
    <g
      className={`xp-part ${active.selected === id ? "is-selected" : ""} ${active.hovered === id ? "is-hovered" : ""} ${className}`}
      role="button"
      tabIndex={0}
      aria-label={`${p.label}: ${p.blurb}`}
      aria-pressed={active.selected === id}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(null)}
      onClick={(e) => { e.stopPropagation(); onSelect(id); }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onSelect(id); }
      }}
    >
      {children}
    </g>
  );
}

function Plate({ inset, t }) {
  const [u0, u1, v0, v1] = inset;
  return (
    <>
      <polygon className="xp-side" points={frontFace(u0, u1, v0, t)} />
      <polygon className="xp-side xp-side-dark" points={sideFace(u1, v0, v1, t)} />
      <polygon className="xp-top" points={quad(u0, u1, v0, v1)} />
    </>
  );
}

function LayerArt({ layer, active, onHover, onSelect }) {
  const a = { active, onHover, onSelect };
  switch (layer.id) {
    case "case":
      return (
        <>
          <Part id="case" {...a}><Plate inset={layer.inset} t={layer.t} /></Part>
          <Part id="speakers" {...a}>
            {[[0.04, 0.13], [0.87, 0.96]].map(([u0, u1]) => (
              <g key={u0}>
                <polygon className="xp-chip" points={quad(u0, u1, 0.12, 0.42)} />
                {[0.18, 0.24, 0.30, 0.36].map((v) => (
                  <polyline key={v} className="xp-detail" points={pts([proj(u0 + 0.015, v), proj(u1 - 0.015, v)])} />
                ))}
              </g>
            ))}
          </Part>
          {/* screw holes */}
          {[[0.03, 0.06], [0.97, 0.06], [0.03, 0.94], [0.97, 0.94], [0.5, 0.06]].map(([u, v]) => {
            const [x, y] = proj(u, v);
            return <circle key={`${u}${v}`} cx={x} cy={y} r="2" className="xp-screw" />;
          })}
        </>
      );
    case "battery":
      return (
        <Part id="battery" {...a}>
          <Plate inset={layer.inset} t={layer.t} />
          {[0.32, 0.5, 0.68].map((u) => (
            <polyline key={u} className="xp-detail" points={pts([proj(u, 0.08), proj(u, 0.42)])} />
          ))}
          <polygon className="xp-accent" points={quad(0.46, 0.54, 0.40, 0.46)} />
        </Part>
      );
    case "board":
      return (
        <>
          <Part id="board" {...a}>
            <Plate inset={layer.inset} t={layer.t} />
            {[0.2, 0.42, 0.62].map((u) => (
              <polyline key={u} className="xp-trace" points={pts([proj(u, 0.5), proj(u + 0.06, 0.72), proj(u + 0.06, 0.94)])} />
            ))}
            <polygon className="xp-chip" points={quad(0.42, 0.56, 0.76, 0.9)} />
          </Part>
          <Part id="ssd" {...a}><polygon className="xp-chip" points={quad(0.13, 0.31, 0.54, 0.66)} /></Part>
          <Part id="ram" {...a}>
            <polygon className="xp-chip" points={quad(0.35, 0.56, 0.54, 0.70)} />
            {[0.40, 0.45, 0.50].map((u) => (
              <polygon key={u} className="xp-accent" points={quad(u, u + 0.03, 0.57, 0.67)} />
            ))}
          </Part>
          <Part id="wifi" {...a}><polygon className="xp-chip" points={quad(0.60, 0.68, 0.53, 0.64)} /></Part>
          <Part id="fan" {...a}>
            <polygon className="xp-chip xp-fan" points={ellipse(0.8, 0.72, 0.1)} />
            <polygon className="xp-accent" points={ellipse(0.8, 0.72, 0.03, 16)} />
          </Part>
          <Part id="port" {...a}><polygon className="xp-chip xp-port" points={quad(0.03, 0.09, 0.78, 0.92)} /></Part>
        </>
      );
    case "deck": {
      const keys = [];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 12; c++) {
          const u0 = 0.09 + c * 0.0685;
          const v0 = 0.48 + r * 0.086;
          keys.push(<polygon key={`${r}-${c}`} className="xp-key" points={quad(u0, u0 + 0.056, v0, v0 + 0.068)} />);
        }
      }
      return (
        <>
          <Part id="keyboard" {...a}>
            <Plate inset={layer.inset} t={layer.t} />
            {keys}
          </Part>
          <Part id="trackpad" {...a}><polygon className="xp-chip xp-pad" points={quad(0.34, 0.66, 0.08, 0.38)} /></Part>
        </>
      );
    }
    case "hinge":
      return (
        <Part id="hinge" {...a}>
          {[[0.1, 0.24], [0.76, 0.9]].map(([u0, u1]) => (
            <g key={u0}>
              <polygon className="xp-side" points={frontFace(u0, u1, 0.9, 7)} />
              <polygon className="xp-side xp-side-dark" points={sideFace(u1, 0.9, 1, 7)} />
              <polygon className="xp-top" points={quad(u0, u1, 0.9, 1)} />
            </g>
          ))}
        </Part>
      );
    case "display":
      return (
        <Part id="display" {...a}>
          <Plate inset={layer.inset} t={layer.t} />
          <polygon className="xp-screen" points={quad(0.04, 0.96, 0.07, 0.93)} />
          <g clipPath="url(#xpScreenClip)">
            <polygon className="xp-scan" points={quad(0.04, 0.96, 0.07, 0.1)} />
          </g>
        </Part>
      );
    default:
      return null;
  }
}

function labelAnchor(layer) {
  if (layer.id === "hinge") return proj(0.9, 0.95);
  const [, u1, v0, v1] = layer.inset;
  return proj(u1, (v0 + v1) / 2);
}

// side panel with data for the selected part

const cache = new Map();

function usePartStats(fault) {
  const [stats, setStats] = useState(cache.get(fault) || null);
  useEffect(() => {
    if (!fault) return;
    if (cache.has(fault)) { setStats(cache.get(fault)); return; }
    let alive = true;
    setStats(null);
    Promise.all([
      api("/api/guides", { params: { fault, page_size: 3 } }),
      api("/api/shops", { params: { fault, sort: "price", page_size: 1 } }),
    ])
      .then(([guides, shops]) => {
        const s = { guides: guides.total, topGuides: guides.items, shops: shops.total, from: shops.items[0]?.price ?? null };
        cache.set(fault, s);
        if (alive) setStats(s);
      })
      .catch(() => alive && setStats({ error: true }));
    return () => { alive = false; };
  }, [fault]);
  return stats;
}

function PartPanel({ id, preview }) {
  const part = id ? PARTS[id] : null;
  const stats = usePartStats(part?.fault);
  if (!part) {
    return (
      <div className="xp-panel card card-cut">
        <h3 className="h3" style={{ marginBottom: 8 }}>No part selected</h3>
        <p className="muted small">
          Select a part from the diagram or the list below it to see repair guides, shops and prices.
        </p>
      </div>
    );
  }
  return (
    <div className={`xp-panel card card-cut ${preview ? "" : "card-accent"}`} aria-live="polite">
      <h3 className="h3" style={{ marginBottom: 6, fontSize: "1.25rem" }}>{part.label}</h3>
      <p className="muted small">{part.blurb}</p>

      <div className="xp-stats">
        <div><strong>{stats?.guides ?? "..."}</strong><span>guides</span></div>
        <div><strong>{stats?.shops ?? "..."}</strong><span>shops</span></div>
        <div><strong>{stats ? (stats.from !== null && stats.from !== undefined ? inr(stats.from) : "-") : "..."}</strong><span>starting at</span></div>
      </div>
      {stats?.error && <p className="xs faint">Couldn't load live numbers. Is the backend running?</p>}

      {!preview && stats?.topGuides?.length > 0 && (
        <div className="stack-sm" style={{ marginBottom: 16 }}>
          {stats.topGuides.map((g) => (
            <Link key={g.id} to={`/hub/guides/${g.id}`} className="xp-guide">
              <span>{g.title}</span>
              <span className="badge">{g.difficulty}</span>
            </Link>
          ))}
        </div>
      )}

      {!preview && (
        <div className="stack-sm">
          <Link className="btn btn-primary btn-block" to={`/assist?q=${encodeURIComponent(part.symptom)}`}>
            Ask the assistant
          </Link>
          <div className="grid-2" style={{ gap: 8 }}>
            <Link className="btn btn-outline btn-sm" to={`/shops?fault=${part.fault}&sort=price`}>Find shops</Link>
            <Link className="btn btn-outline btn-sm" to={`/hub?fault=${part.fault}`}>View guides</Link>
          </div>
        </div>
      )}
    </div>
  );
}


export default function ExplodedLaptop({ autoExplode = true }) {
  const [exploded, setExploded] = useState(false);
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const ref = useRef(null);

  // Explode once when scrolled into view.
  useEffect(() => {
    if (!autoExplode || !ref.current || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setTimeout(() => setExploded(true), 250); io.disconnect(); }
    }, { threshold: 0.45 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [autoExplode]);

  const select = (id) => {
    setExploded(true);
    setSelected((cur) => (cur === id ? null : id));
  };

  const active = { hovered, selected };
  const focusPart = selected || hovered;
  const layerOf = useMemo(() => {
    const map = {};
    LAYERS.forEach((l) => {
      const ids = { case: ["case", "speakers"], battery: ["battery"], board: ["board", "ssd", "ram", "wifi", "fan", "port"],
        deck: ["keyboard", "trackpad"], hinge: ["hinge"], display: ["display"] }[l.id];
      ids.forEach((id) => { map[id] = l.id; });
    });
    return map;
  }, []);
  const focusLayer = focusPart ? layerOf[focusPart] : null;

  return (
    <div className="xp" ref={ref}>
      <div className="xp-stage">
        <div className="xp-toolbar">
          <span className="small faint">Click on a part to see details</span>
          <div className="row" style={{ gap: 6 }}>
            {selected && <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>Clear</button>}
            <button className="btn btn-outline btn-sm" onClick={() => setExploded((x) => !x)} aria-pressed={exploded}>
              {exploded ? "Assemble" : "Explode"}
            </button>
          </div>
        </div>
        <svg
          className={`xp-svg ${exploded ? "is-exploded" : ""} ${focusPart ? "has-focus" : ""}`}
          viewBox="0 -20 640 490"
          role="group"
          aria-label="Exploded laptop diagram. Each part is a button."
          onClick={() => setSelected(null)}
        >
          <defs>
            <clipPath id="xpScreenClip"><polygon points={quad(0.04, 0.96, 0.07, 0.93)} /></clipPath>
            <filter id="xpGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {LAYERS.map((layer, i) => {
            const offset = -(exploded ? i * GAP_EXPLODED : i * GAP_ASSEMBLED);
            const [ax, ay] = labelAnchor(layer);
            const isFocus = focusLayer === layer.id;
            return (
              <g key={layer.id}
                className={`xp-layer ${isFocus ? "is-focus" : ""}`}
                style={{ transform: `translateY(${offset}px)`, transitionDelay: `${(exploded ? i : LAYERS.length - i) * 45}ms` }}>
                <LayerArt layer={layer} active={active} onHover={setHovered} onSelect={select} />
                <g className="xp-label" aria-hidden="true">
                  <line x1={ax + 6} y1={ay} x2={LABEL_X - 6} y2={ay} />
                  <circle cx={ax + 4} cy={ay} r="3" />
                  <text x={LABEL_X} y={ay + 4}>{layer.label}</text>
                </g>
              </g>
            );
          })}
        </svg>
        <div className="xp-legend" role="list" aria-label="Laptop parts">
          {Object.entries(PARTS).map(([id, p]) => (
            <button key={id} role="listitem" className={`chip ${selected === id ? "active" : ""}`}
              onMouseEnter={() => setHovered(id)} onMouseLeave={() => setHovered(null)}
              onClick={() => select(id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <PartPanel id={focusPart} preview={!selected && !!hovered} />
    </div>
  );
}
