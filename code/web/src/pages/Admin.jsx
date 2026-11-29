import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Empty, ErrorBox, Loading, PageHead, Pager } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { dateTime, inr, pct, timeAgo } from "../lib/format.js";
import { useAction, useApi } from "../lib/hooks.js";
import { useToast } from "../lib/toast.jsx";

async function openDocument(shopId, doc) {
  const res = await api(`/api/admin/shops/${shopId}/documents/${doc.id}`, { raw: true });
  const url = URL.createObjectURL(await res.blob());
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function ShopReview({ shop, onDone }) {
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const toast = useToast();
  const decide = (approve) => run(async () => {
    await api(`/api/admin/shops/${shop.id}/verify`, { method: "POST", body: { approve, note } });
    toast(`${shop.name} ${approve ? "approved" : "rejected"}`);
    onDone();
  });
  return (
    <div className="card stack">
      <div className="row-between">
        <div>
          <strong className="card-title">{shop.name}</strong>
          <div className="xs faint mono">registered {timeAgo(shop.created_at)} | {shop.staff.name} | {shop.staff.email}</div>
        </div>
        <span className={`badge ${shop.verification_status === "approved" ? "badge-lime" : shop.verification_status === "rejected" ? "badge-danger" : "badge-amber"}`}>
          {shop.verification_status}
        </span>
      </div>
      <div className="grid-2 small">
        <div className="stack-sm">
          <span className="muted">{shop.address}, {shop.city}</span>
          <span className="muted">{shop.phone}{shop.email ? ` | ${shop.email}` : ""}</span>
          <span className="mono xs faint">{shop.latitude}, {shop.longitude}</span>
          {shop.description && <span className="muted">{shop.description}</span>}
        </div>
        <div className="stack-sm">
          <span className="field-label">prices</span>
          <span className="xs muted">Diagnosis {inr(shop.base_price)}</span>
          {shop.services.map((s) => <span key={s.fault_category} className="xs muted">{s.label} | {inr(s.price_inr)}</span>)}
        </div>
      </div>
      <div className="stack-sm">
        <span className="field-label">documents</span>
        {shop.documents.length === 0 && <span className="xs faint">None uploaded yet. The shop can't be approved until it uploads one.</span>}
        <div className="row">
          {shop.documents.map((d) => (
            <button key={d.id} className="btn btn-outline btn-sm" onClick={() => openDocument(shop.id, d).catch((e) => toast(e.message, "error"))}>
              {d.original_name}
            </button>
          ))}
        </div>
      </div>
      {shop.verification_note && <p className="xs faint">Previous note: {shop.verification_note}</p>}
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to the shop (required when rejecting)" aria-label="Note" />
      {error && <div className="form-error">{error}</div>}
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={busy || shop.documents.length === 0} onClick={() => decide(true)}>Approve</button>
        <button className="btn btn-danger btn-sm" disabled={busy || !note.trim()} onClick={() => decide(false)}>Reject</button>
      </div>
    </div>
  );
}

function VerificationTab() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi("/api/admin/shops", { status, page, page_size: 10 });
  return (
    <>
      <div className="chip-row" style={{ marginBottom: 16 }}>
        {["pending", "approved", "rejected", "all"].map((s) => (
          <button key={s} className={`chip ${status === s ? "active" : ""}`} onClick={() => { setStatus(s); setPage(1); }}>{s}</button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && data.items.length === 0 && <Empty title={status === "pending" ? "No shops waiting" : "None"}>New registrations appear here.</Empty>}
      <div className="stack">{data?.items.map((s) => <ShopReview key={s.id} shop={s} onDone={reload} />)}</div>
      {data && <Pager page={page} pageSize={10} total={data.total} onPage={setPage} />}
    </>
  );
}

function Metric({ label, value, target, ok, sub }) {
  return (
    <div className={`tile ${ok ? "tile-lime" : ""}`}>
      <div className="tile-value">{value}</div>
      <div className="tile-label">{label}</div>
      {(target || sub) && (
        <div className="row" style={{ gap: 6, marginTop: 8 }}>
          {target && <span className={`badge ${ok === undefined ? "" : ok ? "badge-outline-lime" : "badge-amber"}`}>{ok === undefined ? "no data" : ok ? "on target" : "below target"} | {target}</span>}
          {sub && <span className="xs faint">{sub}</span>}
        </div>
      )}
    </div>
  );
}

function MetricsTab() {
  const [days, setDays] = useState(30);
  const { data: m, error, loading, reload } = useApi("/api/admin/metrics", { days });
  const tta = m?.time_to_answer;
  const rel = m?.retrieval_relevance;
  const req = m?.requests;
  const up = m?.uptime;
  return (
    <>
      <div className="row-between" style={{ marginBottom: 16 }}>
        <div className="chip-row">
          {[7, 30, 90].map((d) => <button key={d} className={`chip ${days === d ? "active" : ""}`} onClick={() => setDays(d)}>last {d} days</button>)}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={reload}>Refresh</button>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !m && <Loading />}
      {m && (
        <div className="stack-lg">
          <div>
            <span className="eyebrow">Primary metric: time to answer</span>
            <div className="tiles" style={{ marginTop: 12 }}>
              <Metric label="median time-to-answer" value={tta.median_ms === null ? "-" : `${(tta.median_ms / 1000).toFixed(2)}s`} target="≤ 3s"
                ok={tta.median_ms === null ? undefined : tta.median_ms <= tta.target_median_ms} />
              <Metric label="p90 time-to-answer" value={tta.p90_ms === null ? "-" : `${(tta.p90_ms / 1000).toFixed(2)}s`} />
              <Metric label="answered within 3s" value={pct(tta.share_within_3s)} />
              <Metric label="assistant queries" value={tta.queries} />
            </div>
          </div>
          <div>
            <span className="eyebrow">Secondary metrics</span>
            <div className="tiles" style={{ marginTop: 12 }}>
              <Metric label="request completion rate" value={pct(req.completion_rate)} sub={`${req.completed} done | ${req.cancelled} cancelled | ${req.rejected} rejected | ${req.abandoned} abandoned`} />
              <Metric label="queries with a guide or shop" value={pct(rel.rate_with_result)} sub={`${pct(rel.rate_with_guide)} had a guide`} />
              <Metric label="answers marked helpful" value={pct(rel.helpful_rate)} sub={`${rel.ratings} ratings`} />
              <Metric label="average clarity" value={m.clarity.average ?? "-"} sub={`out of 5 | ${m.clarity.ratings} ratings`} />
              <Metric label="uptime, business hours" value={up.uptime === null ? "-" : pct(up.uptime, 2)} target="≥ 99%"
                ok={up.uptime === null ? undefined : up.uptime >= up.target} sub={up.business_hours} />
            </div>
          </div>
          <div className="grid-2">
            <div className="card">
              <div className="card-head"><span className="card-title">Answer mode</span><span className="xs faint">How the RAG answered</span></div>
              <div className="stack-sm">
                {Object.entries(m.rag_modes).length === 0 && <p className="small faint">No queries yet.</p>}
                {Object.entries(m.rag_modes).map(([mode, n]) => (
                  <div className="bar-row" key={mode}>
                    <span className="label mono xs">{mode}</span>
                    <div className="bar"><i style={{ width: `${(n / tta.queries) * 100}%` }} /></div>
                    <span className="val">{n}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-head"><span className="card-title">Requests by status</span><span className="mono xs faint">{req.created} created</span></div>
              <div className="stack-sm">
                {Object.entries(req.by_status).map(([s, n]) => (
                  <div className="bar-row" key={s}>
                    <span className="label mono xs">{s}</span>
                    <div className="bar"><i style={{ width: `${(n / Math.max(req.created, 1)) * 100}%` }} /></div>
                    <span className="val">{n}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="xs faint">Definitions follow proposal section 6. See <code>code/backend/app/services/metrics.py</code>.</p>
        </div>
      )}
    </>
  );
}

function QueriesTab() {
  const { data, error, loading, reload } = useApi("/api/admin/queries", { limit: 100 });
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && data.length === 0 && <Empty title="No assistant queries yet" />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Query</th><th>Mode</th><th className="num">TTA</th><th className="num">Guides</th><th className="num">Shops</th><th>Feedback</th></tr></thead>
            <tbody>
              {data.map((q) => (
                <tr key={q.id}>
                  <td className="mono xs">{dateTime(q.created_at)}</td>
                  <td><strong>{q.query}</strong>{q.rag_error && <div className="xs" style={{ color: "var(--danger)" }}>{q.rag_error}</div>}</td>
                  <td><span className="badge">{q.rag_mode}</span></td>
                  <td className="num">{q.total_ms} ms</td>
                  <td className="num">{q.n_guides}</td>
                  <td className="num">{q.n_shops}</td>
                  <td className="mono xs">{q.helpful === null ? "" : q.helpful ? "Helpful" : "Not helpful"} {q.clarity ? `${q.clarity}/5` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "verify";
  const tabs = [["verify", "Shop verification"], ["metrics", "Evaluation metrics"], ["queries", "Assistant log"]];
  return (
    <div className="wrap page">
      <PageHead title="Admin Dashboard">Verify shops and check the evaluation metrics.</PageHead>
      <div className="tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? "active" : ""}`} onClick={() => setParams({ tab: id }, { replace: true })}>{label}</button>
        ))}
      </div>
      {tab === "verify" && <VerificationTab />}
      {tab === "metrics" && <MetricsTab />}
      {tab === "queries" && <QueriesTab />}
    </div>
  );
}
