import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Empty, ErrorBox, Loading, PageHead, Pager, RepairProgress, StaleBadge, StarInput, Stars, StatusBadge,
} from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { dateTime, inr, timeAgo } from "../lib/format.js";
import { useAction, useApi } from "../lib/hooks.js";
import { useToast } from "../lib/toast.jsx";

const STATES = [["open", "Open"], ["closed", "Closed"], ["", "All"]];

export function MyRepairs() {
  const [state, setState] = useState("open");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi("/api/requests/mine", { state, page, page_size: 10 });
  return (
    <div className="wrap page">
      <PageHead title="My Repairs" actions={<Link className="btn btn-primary" to="/assist">New repair</Link>}>
        All your repair requests and their current status.
      </PageHead>
      <div className="tabs" role="tablist">
        {STATES.map(([v, l]) => (
          <button key={l} role="tab" aria-selected={state === v} className={`tab ${state === v ? "active" : ""}`}
            onClick={() => { setState(v); setPage(1); }}>{l}</button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && data.items.length === 0 && (
        <Empty title={state === "open" ? "No open repairs" : "Nothing here yet"}>
          Describe a problem to the <Link className="lime" to="/assist">assistant</Link> to find a shop.
        </Empty>
      )}
      <div className="stack">
        {data?.items.map((r) => (
          <Link key={r.tracking_id} to={`/repairs/${r.tracking_id}`} className="card card-link">
            <div className="row-between">
              <div className="row">
                <span className="mono lime">{r.tracking_id}</span>
                <StatusBadge status={r.status} />
                <StaleBadge req={r} />
              </div>
              <span className="mono xs faint">updated {timeAgo(r.last_updated)}</span>
            </div>
            <div className="row-between" style={{ marginTop: 10 }}>
              <div>
                <strong>{r.device_name}</strong>
                <span className="muted small"> | {r.fault_label} | {r.shop.name}</span>
              </div>
              <span className="mono small">{inr(r.final_cost ?? r.estimated_cost)}</span>
            </div>
            <RepairProgress status={r.status} history={r.history} />
          </Link>
        ))}
      </div>
      {data && <Pager page={page} pageSize={10} total={data.total} onPage={setPage} />}
    </div>
  );
}

function Timeline({ history, showActor }) {
  return (
    <div className="timeline">
      {[...history].reverse().map((h, i) => (
        <div className="timeline-item" key={i}>
          <div className="row" style={{ gap: 10 }}>
            <strong className="small">{h.status_label}</strong>
            <span className="mono xs faint">{dateTime(h.created_at)}</span>
          </div>
          {(() => {
            const cost = h.final_cost !== null && h.final_cost !== undefined ? `final ${inr(h.final_cost)}`
              : h.estimated_cost !== null && h.estimated_cost !== undefined ? `estimate ${inr(h.estimated_cost)}` : "";
            const text = [h.note, cost].filter(Boolean).join(" | ");
            return text ? <p className="small muted">{text}</p> : null;
          })()}
          {showActor && h.changed_by && <p className="xs faint">by {h.changed_by}</p>}
        </div>
      ))}
    </div>
  );
}

function ReviewForm({ tid, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const { busy, error, run } = useAction();
  const toast = useToast();
  return (
    <form className="card card-accent stack" onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        const r = await api(`/api/requests/${tid}/review`, { method: "POST", body: { rating, comment } });
        toast("Review posted. Thanks!");
        onDone(r);
      });
    }}>
      <span className="eyebrow">Rate this repair</span>
      <StarInput value={rating} onChange={setRating} label="Rate the shop" />
      <textarea className="textarea" style={{ minHeight: 80 }} value={comment} onChange={(e) => setComment(e.target.value)}
        placeholder="How was the shop? (optional)" maxLength={2000} />
      {error && <div className="form-error">{error}</div>}
      <button className="btn btn-primary" disabled={!rating || busy}>{busy ? "Posting..." : "Post review"}</button>
    </form>
  );
}

export function RepairDetail() {
  const { tid } = useParams();
  const [params] = useSearchParams();
  const { data: req, error, loading, setData, reload } = useApi(`/api/requests/${tid}`);
  const { busy, error: actionError, run } = useAction();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  if (loading && !req) return <div className="wrap page"><Loading /></div>;
  if (error) return <div className="wrap page"><ErrorBox error={error} onRetry={reload} /></div>;

  const copy = () => navigator.clipboard?.writeText(req.tracking_id).then(() => toast("Tracking ID copied"));
  const cancel = () => run(async () => {
    setData(await api(`/api/requests/${tid}/cancel`, { method: "POST", body: { note: "" } }));
    setConfirming(false);
    toast("Request cancelled");
  });

  return (
    <div className="wrap page">
      <button className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }} onClick={() => navigate("/repairs")}>Back to my repairs</button>
      {params.get("new") && (
        <div className="notice notice-lime" style={{ margin: "14px 0" }}>
          Request sent to {req.shop.name}. Keep your tracking ID. Anyone with it can check progress at <Link className="lime" to={`/track/${req.tracking_id}`}>/track</Link>.
        </div>
      )}
      <div className="row-between" style={{ margin: "16px 0 8px", alignItems: "flex-end" }}>
        <div>
          <span className="small faint">Tracking ID</span>
          <div className="row">
            <span className="tracking-id">{req.tracking_id}</span>
            <button className="btn btn-ghost btn-sm" onClick={copy}>copy</button>
          </div>
        </div>
        <div className="row">
          <StatusBadge status={req.status} />
          <StaleBadge req={req} />
        </div>
      </div>
      <RepairProgress status={req.status} history={req.history} />
      {req.is_stale && (
        <div className="notice notice-amber" style={{ marginBottom: 16 }}>
          The shop hasn't updated this repair for {Math.round(req.hours_since_update)} hours. The status may be out of date. Call them on&nbsp;<a className="lime" href={`tel:${req.shop.phone}`}>{req.shop.phone}</a>
        </div>
      )}

      <div className="split" style={{ marginTop: 24 }}>
        <div className="stack-lg">
          <div className="card">
            <div className="grid-3">
              <div><div className="xs faint">Device</div><strong>{req.device_name}</strong></div>
              <div><div className="xs faint">Repair</div><strong>{req.fault_label}</strong></div>
              <div>
                <div className="xs faint">{req.final_cost !== null ? "Final cost" : "Estimate"}</div>
                <strong className="lime">{inr(req.final_cost ?? req.estimated_cost)}</strong>
              </div>
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>{req.description}</p>
          </div>
          <div>
            <span className="eyebrow">History</span>
            <div style={{ marginTop: 14 }}><Timeline history={req.history} /></div>
          </div>
        </div>
        <aside className="stack">
          <div className="card stack-sm">
            <span className="eyebrow">Shop</span>
            <Link className="card-title" to={`/shops/${req.shop.id}`}>{req.shop.name}</Link>
            <p className="small muted">{req.shop.address}</p>
            <a className="small lime" href={`tel:${req.shop.phone}`}>{req.shop.phone}</a>
          </div>
          {req.review && (
            <div className="card stack-sm">
              <span className="eyebrow">Your review</span>
              <Stars value={req.review.rating} />
              {req.review.comment && <p className="small muted">{req.review.comment}</p>}
            </div>
          )}
          {req.can_review && <ReviewForm tid={req.tracking_id} onDone={setData} />}
          {req.can_cancel && (
            <div className="card stack-sm">
              {confirming ? (
                <>
                  <p className="small">Cancel this repair request? The shop will be told.</p>
                  {actionError && <div className="form-error">{actionError}</div>}
                  <div className="row">
                    <button className="btn btn-danger btn-sm" disabled={busy} onClick={cancel}>Yes, cancel</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Keep it</button>
                  </div>
                </>
              ) : (
                <button className="btn btn-danger btn-sm" onClick={() => setConfirming(true)}>Cancel request</button>
              )}
              <p className="xs faint">You can cancel until repair work starts.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export function Track() {
  const { tid } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(tid || "");
  const { data, error, loading } = useApi(tid ? `/api/track/${tid}` : null);
  return (
    <div className="wrap page" style={{ maxWidth: 860 }}>
      <PageHead title="Track Your Repair">
        Enter your tracking ID to check the status of a repair. No login needed.
      </PageHead>
      <form className="prompt" onSubmit={(e) => { e.preventDefault(); if (input.trim()) navigate(`/track/${input.trim().toUpperCase()}`); }}>
        <span className="prompt-sigil" aria-hidden="true">#</span>
        <label htmlFor="tid" className="sr-only">Tracking ID</label>
        <input id="tid" value={input} onChange={(e) => setInput(e.target.value)} placeholder="RF-7K2M9Q" style={{ textTransform: "uppercase" }} />
        <button className="btn btn-primary btn-sm">Track</button>
      </form>
      <div style={{ marginTop: 24 }}>
        {loading && tid && <Loading />}
        {error && <ErrorBox error={error} />}
        {data && (
          <div className="card stack">
            <div className="row-between">
              <span className="tracking-id">{data.tracking_id}</span>
              <div className="row"><StatusBadge status={data.status} /><StaleBadge req={data} /></div>
            </div>
            <RepairProgress status={data.status} history={data.history} />
            <div className="grid-3">
              <div><div className="xs faint">Device</div><strong>{data.device_name}</strong></div>
              <div><div className="xs faint">Repair</div><strong>{data.fault_label}</strong></div>
              <div><div className="xs faint">Cost</div><strong className="lime">{inr(data.final_cost ?? data.estimated_cost)}</strong></div>
            </div>
            <div className="row-between notice">
              <span><strong>{data.shop.name}</strong>, {data.shop.city}</span>
              <span className="mono xs">last updated {timeAgo(data.last_updated)}</span>
            </div>
            <Timeline history={data.history} />
          </div>
        )}
      </div>
    </div>
  );
}

export { Timeline };
