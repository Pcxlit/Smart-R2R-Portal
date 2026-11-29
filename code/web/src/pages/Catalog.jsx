import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Empty, ErrorBox, FaultSelect, Loading, PageHead, Pager, ScoreBreakdown, ScoreGauge, SourceCard,
} from "../components/ui.jsx";
import { inr, timeAgo } from "../lib/format.js";
import { useApi } from "../lib/hooks.js";

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* Hub */

function GuidesTab({ fault, setFault }) {
  const [q, setQ] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, fault, difficulty]);
  const { data: difficulties } = useApi("/api/guides/difficulties");
  const { data, error, loading } = useApi("/api/guides", { q: dq, fault, difficulty, page, page_size: 15 });
  return (
    <>
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guides or models..." aria-label="Search guides" />
        <FaultSelect includeAll value={fault} onChange={setFault} />
        <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
          <option value="">Any difficulty</option>
          {difficulties?.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <ErrorBox error={error} />
      {loading && !data && <Loading lines={6} />}
      {data && (
        <>
          <p className="mono xs faint" style={{ marginBottom: 12 }}>{data.total} guides</p>
          {data.items.length === 0 ? <Empty title="No guides match">Try another fault or search term.</Empty> : (
            <div className="stack-sm">
              {data.items.map((g, i) => <SourceCard key={g.id} guide={g} index={(page - 1) * 15 + i} />)}
            </div>
          )}
          <Pager page={page} pageSize={15} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}

function PartsTab({ fault, setFault }) {
  const [q, setQ] = useState("");
  const [genuine, setGenuine] = useState(false);
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, fault, genuine]);
  const { data, error, loading } = useApi("/api/parts", { q: dq, fault, genuine_only: genuine || "", page, page_size: 20 });
  return (
    <>
      <div className="grid-3" style={{ marginBottom: 20, alignItems: "center" }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Part name or laptop model..." aria-label="Search parts" />
        <FaultSelect includeAll value={fault} onChange={setFault} />
        <label className="check"><input type="checkbox" checked={genuine} onChange={(e) => setGenuine(e.target.checked)} /> Genuine parts only</label>
      </div>
      <ErrorBox error={error} />
      {loading && !data && <Loading lines={6} />}
      {data && (data.items.length === 0 ? <Empty title="No parts in stock match">Shops update their inventory regularly. Check back later.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Part</th><th>Fits</th><th>Shop</th><th className="num">Stock</th><th className="num">Price</th></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      <span className="badge">{p.fault_label}</span>
                      {p.is_genuine && <span className="badge badge-outline-lime">genuine</span>}
                    </div>
                  </td>
                  <td className="small">{p.device_id ? <Link className="lime" to={`/devices/${p.device_id}`}>{p.device_name}</Link> : p.compatible_models || "-"}</td>
                  <td><Link to={`/shops/${p.shop.id}`}>{p.shop.name}</Link><div className="xs faint mono">updated {timeAgo(p.updated_at)}</div></td>
                  <td className="num">{p.quantity}</td>
                  <td className="num lime">{inr(p.price_inr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {data && <Pager page={page} pageSize={20} total={data.total} onPage={setPage} />}
    </>
  );
}

function SourcesTab() {
  const { data, error } = useApi("/api/parts/sourcing-links");
  return (
    <>
      <ErrorBox error={error} />
      <p className="muted small" style={{ marginBottom: 16 }}>Official manufacturer pages for genuine parts, manuals and self-repair programmes.</p>
      <div className="grid-3">
        {data?.map((l) => (
          <a key={l.url} className="card card-link stack-sm" href={l.url} target="_blank" rel="noreferrer">
            <span className="badge badge-outline-lime" style={{ alignSelf: "flex-start" }}>{l.brand}</span>
            <strong>{l.name}</strong>
            <span className="mono xs faint">{l.url.replace(/^https:\/\//, "")}</span>
          </a>
        ))}
      </div>
    </>
  );
}

const TABS = [["guides", "Repair guides"], ["parts", "Spare parts"], ["sources", "Official sources"]];

export function Hub() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "guides";
  const fault = params.get("fault") || "";
  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  return (
    <div className="wrap page">
      <PageHead title="Parts & Guides">
        Repair guides, spare parts available at verified shops, and links to official manufacturer support pages.
      </PageHead>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? "active" : ""}`} onClick={() => update({ tab: id })}>{label}</button>
        ))}
      </div>
      {tab === "guides" && <GuidesTab fault={fault} setFault={(f) => update({ fault: f })} />}
      {tab === "parts" && <PartsTab fault={fault} setFault={(f) => update({ fault: f })} />}
      {tab === "sources" && <SourcesTab />}
    </div>
  );
}

export function GuideDetail() {
  const { id } = useParams();
  const { data: g, error, loading } = useApi(`/api/guides/${id}`);
  if (loading) return <div className="wrap page"><Loading /></div>;
  if (error) return <div className="wrap page"><ErrorBox error={error} /></div>;
  return (
    <div className="wrap page" style={{ maxWidth: 900 }}>
      <Link to="/hub" className="small faint">Back to guides</Link>
      <div style={{ margin: "14px 0 24px" }}>
        <h1 style={{ fontSize: "1.6rem", fontWeight: 600, margin: "0 0 14px" }}>{g.title}</h1>
        <div className="row">
          <span className="badge badge-outline-lime">{g.difficulty}</span>
          <span className="badge">{g.fault_label}</span>
          {g.device_id && <Link className="badge" to={`/devices/${g.device_id}`}>{g.device_name}</Link>}
          <span className="mono xs faint">{g.step_count} steps</span>
        </div>
      </div>
      {g.tools.length > 0 && (
        <div className="card card-tight" style={{ marginBottom: 20 }}>
          <span className="eyebrow">Tools needed</span>
          <div className="chip-row" style={{ marginTop: 10 }}>{g.tools.map((t) => <span key={t} className="badge">{t}</span>)}</div>
        </div>
      )}
      <div className="steps">
        {g.steps.length ? g.steps.map((s, i) => {
          const text = s.replace(/^Step \d+:\s*/i, "");
          return (
            <div className="step" key={i}>
              <span className="step-n">{String(i + 1).padStart(2, "0")}</span>
              <p>{text}</p>
            </div>
          );
        }) : <pre className="card small muted" style={{ whiteSpace: "pre-wrap" }}>{g.body}</pre>}
      </div>
      <div className="notice notice-dashed" style={{ marginTop: 24 }}>
        <span>{g.attribution} {g.url && <a className="lime" href={g.url} target="_blank" rel="noreferrer">Open the original guide</a>}</span>
      </div>
      <div className="row" style={{ marginTop: 20 }}>
        <Link className="btn btn-primary" to={`/shops?fault=${g.fault_category}&sort=price`}>Rather have a shop do it?</Link>
        <Link className="btn btn-outline" to={`/assist?q=${encodeURIComponent(g.title)}`}>Ask the assistant</Link>
      </div>
    </div>
  );
}

/* Devices */

export function Devices() {
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState("score");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, brand, sort]);
  const { data: brands } = useApi("/api/devices/brands");
  const { data, error, loading } = useApi("/api/devices", { q: dq, brand, sort, page, page_size: 24 });
  return (
    <div className="wrap page">
      <PageHead title="Reparability Scores">
        Each laptop model gets a score out of 10 based on available guides, repair difficulty, tools needed and parts availability.
      </PageHead>
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search models..." aria-label="Search models" />
        <select className="select" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand">
          <option value="">All brands</option>
          {brands?.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="score">Most repairable first</option>
          <option value="name">A–Z</option>
        </select>
      </div>
      <ErrorBox error={error} />
      {loading && !data && <Loading lines={6} />}
      {data && data.items.length === 0 && <Empty title="No models match">Try another brand or search.</Empty>}
      <div className="grid-3">
        {data?.items.map((d) => (
          <Link key={d.id} to={`/devices/${d.id}`} className="card card-link row" style={{ flexWrap: "nowrap", gap: 16 }}>
            <ScoreGauge score={d.reparability_score} small />
            <div style={{ minWidth: 0 }}>
              <span className="xs faint">{d.brand}</span>
              <div className="card-title" style={{ fontSize: "0.94rem" }}>{d.name}</div>
              <span className="xs faint">{d.guide_count} guide{d.guide_count === 1 ? "" : "s"}</span>
            </div>
          </Link>
        ))}
      </div>
      {data && <Pager page={page} pageSize={24} total={data.total} onPage={setPage} />}
    </div>
  );
}

export function DeviceDetail() {
  const { id } = useParams();
  const { data: d, error, loading } = useApi(`/api/devices/${id}`);
  if (loading) return <div className="wrap page"><Loading /></div>;
  if (error) return <div className="wrap page"><ErrorBox error={error} /></div>;
  const rep = d.reparability;
  const verdict = rep.score === null ? "Not enough data yet" : rep.score >= 7 ? "Easy to repair" : rep.score >= 4 ? "Repairable with care" : "Hard to repair";
  return (
    <div className="wrap page">
      <Link to="/devices" className="small faint">Back to all models</Link>
      <div className="card card-accent card-cut" style={{ margin: "14px 0 28px" }}>
        <div className="row" style={{ gap: 32, alignItems: "center" }}>
          <ScoreGauge score={rep.score} />
          <div style={{ flex: "1 1 280px", minWidth: 0 }}>
            <span className="small faint">{d.brand}</span>
            <h1 style={{ fontSize: "1.6rem", fontWeight: 600, margin: "4px 0 6px" }}>{d.name}</h1>
            <p className="lime" style={{ fontWeight: 600 }}>{verdict}</p>
            <p className="xs faint mono" style={{ marginTop: 6 }}>
              {rep.guide_count} guides | {rep.fault_types_covered.length} fault types covered ·{" "}
              {rep.average_tools_per_guide ?? "-"} tools per guide | {rep.parts_in_stock} parts in stock
            </p>
          </div>
          {rep.score !== null && <div style={{ flex: "1 1 300px" }}><ScoreBreakdown rep={rep} /></div>}
        </div>
      </div>
      <div className="split">
        <div>
          <span className="eyebrow">Repair guides</span>
          <div className="stack-sm" style={{ marginTop: 12 }}>
            {d.guides.length === 0 && <Empty title="No guides yet" />}
            {d.guides.map((g, i) => <SourceCard key={g.id} guide={g} index={i} />)}
          </div>
        </div>
        <aside className="stack">
          <div className="card stack-sm">
            <span className="eyebrow">Parts in stock</span>
            {d.parts.length === 0 && <p className="small faint">No verified shop lists parts for this model yet.</p>}
            {d.parts.map((p) => (
              <div key={p.id} className="row-between small" style={{ padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}>
                <div style={{ minWidth: 0 }}>
                  <div>{p.name.split(" - ")[0]}</div>
                  <Link className="xs faint" to={`/shops/${p.shop.id}`}>{p.shop.name}</Link>
                </div>
                <span className="mono lime">{inr(p.price_inr)}</span>
              </div>
            ))}
          </div>
          <Link className="btn btn-primary" to={`/assist?q=${encodeURIComponent(d.name + " ")}`}>Ask about this model</Link>
          <p className="xs faint">How the score works: documentation (0–4), ease (0–3), tools (0–1) and parts (0–2). Calculated from the guides and verified shops' inventories.</p>
        </aside>
      </div>
    </div>
  );
}
