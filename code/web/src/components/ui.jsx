import { Link } from "react-router-dom";
import { useMeta } from "../lib/meta.jsx";
import { inr, km, timeAgo } from "../lib/format.js";

export function PageHead({ title, children, actions }) {
  return (
    <div className="row-between" style={{ alignItems: "flex-end", marginBottom: "var(--s8)" }}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Loading({ lines = 3 }) {
  return (
    <div className="stack-sm" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: i === 0 ? 24 : 16, width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="form-error row-between" role="alert">
      <span>{error.message || String(error)}</span>
      {onRetry && <button className="btn btn-ghost btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>page {page} / {pages} | {total} results</span>
      <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function Stars({ value, count }) {
  const full = Math.round(value || 0);
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="stars" aria-label={`${(value || 0).toFixed(1)} out of 5`}>
        {[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= full ? "" : "off"}>★</span>)}
      </span>
      {count !== undefined && (
        <span className="xs faint mono">{count ? `${value.toFixed(1)} | ${count} review${count === 1 ? "" : "s"}` : "no reviews yet"}</span>
      )}
    </span>
  );
}

export function StarInput({ value, onChange, label = "Rating" }) {
  return (
    <div className="star-input" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} star${i > 1 ? "s" : ""}`}
          className={i <= value ? "on" : ""} onClick={() => onChange(i)}>★</button>
      ))}
    </div>
  );
}

const STATUS_STYLE = {
  completed: "badge-lime",
  ready_for_pickup: "badge-outline-lime",
  awaiting_parts: "badge-amber",
  rejected: "badge-danger",
  cancelled: "badge-rust",
};

export function StatusBadge({ status }) {
  const { statusLabel } = useMeta();
  return <span className={`badge ${STATUS_STYLE[status] || "badge-outline-lime"}`}>{statusLabel(status)}</span>;
}

export function StaleBadge({ req }) {
  if (!req.is_stale) return null;
  return (
    <span className="badge badge-amber" title="No update from the shop for a while">
      stale | {Math.round(req.hours_since_update)}h
    </span>
  );
}

const MAIN_PATH = ["submitted", "accepted", "diagnosing", "in_repair", "ready_for_pickup", "completed"];

/** Horizontal progress through the main repair states. */
export function RepairProgress({ status, history = [] }) {
  const { statusLabel } = useMeta();
  if (status === "cancelled" || status === "rejected") return null;
  const seenParts = status === "awaiting_parts" || history.some((h) => h.status === "awaiting_parts");
  const steps = seenParts ? [...MAIN_PATH.slice(0, 3), "awaiting_parts", ...MAIN_PATH.slice(3)] : MAIN_PATH;
  const current = steps.indexOf(status);
  return (
    <div className="progress" style={{ "--steps": steps.length }} aria-label={`Progress: ${statusLabel(status)}`}>
      {steps.map((s, i) => (
        <div key={s} className={`progress-step ${i < current || status === "completed" ? "done" : ""} ${i === current ? "current" : ""}`}>
          <i className="node" />
          <span>{statusLabel(s)}</span>
        </div>
      ))}
    </div>
  );
}

/** Ring gauge for the 0-10 reparability score. */
export function ScoreGauge({ score, max = 10, small = false }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const frac = score === null || score === undefined ? 0 : Math.max(0, Math.min(1, score / max));
  return (
    <div className={`gauge ${small ? "gauge-sm" : ""}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line-soft)" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--lime)" strokeWidth="8" strokeLinecap="butt"
          strokeDasharray={`${c * frac} ${c}`} style={{ transition: "stroke-dasharray .9s var(--ease)" }} />
      </svg>
      <div className="gauge-value">
        <strong>{score === null || score === undefined ? "-" : score.toFixed(1)}</strong>
        {!small && <span>/ {max}</span>}
      </div>
    </div>
  );
}

const BREAKDOWN_LABELS = {
  documentation: "Documentation",
  ease: "Ease of repair",
  tools: "Common tools",
  parts: "Parts in stock",
};

export function ScoreBreakdown({ rep }) {
  return (
    <div className="stack-sm">
      {Object.entries(rep.breakdown).map(([k, v]) => (
        <div className="bar-row" key={k}>
          <span className="label">{BREAKDOWN_LABELS[k] || k}</span>
          <div className="bar"><i style={{ width: `${(v / rep.breakdown_max[k]) * 100}%` }} /></div>
          <span className="val">{v} / {rep.breakdown_max[k]}</span>
        </div>
      ))}
    </div>
  );
}

export function ShopCard({ shop, fault, children }) {
  return (
    <div className="card shop-card">
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 10 }}>
          <h3><Link to={`/shops/${shop.id}`} className="card-title">{shop.name}</Link></h3>
          {shop.verified && <span className="verified">Verified</span>}
        </div>
        <Stars value={shop.rating} count={shop.review_count} />
        <div className="shop-meta">
          <span>{shop.address}</span>
          {shop.distance_km !== null && shop.distance_km !== undefined && (
            <span className="mono lime">{km(shop.distance_km)} away</span>
          )}
          {shop.opening_hours && <span className="mono faint">{shop.opening_hours}</span>}
        </div>
        {children && <div style={{ marginTop: 14 }}>{children}</div>}
      </div>
      <div className="price">
        <strong>{inr(shop.price)}</strong>
        <span>{fault ? "for this repair" : "starting from"}</span>
      </div>
    </div>
  );
}

export function SourceCard({ guide, index }) {
  const inner = (
    <>
      <span className="source-idx">{index + 1}</span>
      <div style={{ minWidth: 0 }}>
        <h4>{guide.title}</h4>
        <div className="source-file">
          {guide.source_file}
          {guide.device_name ? ` | ${guide.device_name}` : ""}
        </div>
      </div>
      {guide.difficulty && guide.difficulty !== "unknown" && <span className="badge">{guide.difficulty}</span>}
    </>
  );
  if (guide.id) return <Link className="source" to={`/hub/guides/${guide.id}`}>{inner}</Link>;
  if (guide.url) return <a className="source" href={guide.url} target="_blank" rel="noreferrer">{inner}</a>;
  return <div className="source">{inner}</div>;
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function FaultSelect({ value, onChange, includeAll = false, id, required }) {
  const { fault_categories } = useMeta();
  return (
    <select id={id} className="select" value={value || ""} required={required} onChange={(e) => onChange(e.target.value)}>
      {includeAll ? <option value="">All repairs</option> : <option value="" disabled>Choose...</option>}
      {fault_categories.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
    </select>
  );
}

export function Updated({ iso }) {
  return <span className="mono xs faint" title={iso}>updated {timeAgo(iso)}</span>;
}
