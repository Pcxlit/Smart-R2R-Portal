import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorBox, PageHead, ScoreBreakdown, ScoreGauge, ShopCard, SourceCard, StarInput } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { useLocation2 } from "../lib/hooks.js";
import { useToast } from "../lib/toast.jsx";

const EXAMPLES = [
  "battery drains fast and looks swollen",
  "hinge is loose and creaking",
  "laptop overheats and the fan is loud",
  "some keyboard keys stopped working",
  "laptop only charges at an angle",
];

const MODE_LABEL = {
  llm: "AI answer from guides",
  retrieval_only: "guide excerpts",
  none: "no matching guide",
  unavailable: "assistant offline",
};

function Feedback({ result }) {
  const toast = useToast();
  const [helpful, setHelpful] = useState(null);
  const [clarity, setClarity] = useState(0);
  const send = (body) =>
    api("/api/assistant/feedback", {
      method: "POST",
      body: { query_id: result.query_id, feedback_token: result.feedback_token, ...body },
    }).catch((e) => toast(e.message, "error"));
  return (
    <div className="feedback">
      <span className="small faint">Was this helpful?</span>
      <div className="row" style={{ gap: 6 }}>
        <button className={`chip ${helpful === true ? "active" : ""}`} aria-pressed={helpful === true}
          onClick={() => { setHelpful(true); send({ helpful: true }); }}>Yes</button>
        <button className={`chip ${helpful === false ? "active" : ""}`} aria-pressed={helpful === false}
          onClick={() => { setHelpful(false); send({ helpful: false }); }}>No</button>
      </div>
      <span className="small faint" style={{ marginLeft: 8 }}>Rate clarity:</span>
      <StarInput value={clarity} label="How clear was the answer" onChange={(v) => { setClarity(v); send({ clarity: v }); toast("Thanks for the rating"); }} />
    </div>
  );
}

function requestLink(shop, result) {
  const p = new URLSearchParams({ shop: shop.id });
  if (result.fault_category) p.set("fault", result.fault_category);
  if (result.device) { p.set("device", result.device.name); p.set("device_id", result.device.id); }
  p.set("query", result.query_id);
  p.set("desc", result.query);
  return `/request/new?${p}`;
}

export default function Assistant() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const location = useLocation2();
  const lastRun = useRef("");

  const ask = async (text) => {
    const query = (text ?? q).trim();
    if (query.length < 3) return;
    setQ(query);
    setLoading(true);
    setError(null);
    setResult(null);
    lastRun.current = query;
    if (params.get("q") !== query) setParams({ q: query }, { replace: true });
    try {
      const body = { query, ...(location.loc ? { latitude: location.loc.lat, longitude: location.loc.lng } : {}) };
      setResult(await api("/api/assistant/query", { method: "POST", body }));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  // Run the query from the URL (links from the home page and exploded view).
  useEffect(() => {
    const fromUrl = params.get("q");
    if (fromUrl && fromUrl !== lastRun.current) ask(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // Re-rank shops once location arrives.
  useEffect(() => {
    if (location.loc && lastRun.current) ask(lastRun.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.loc]);

  return (
    <div className="wrap page">
      <PageHead title="Repair Assistant">
        Describe the problem with your laptop and we'll find relevant repair guides and nearby repair shops.
      </PageHead>

      <form className="prompt" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <span className="prompt-sigil" aria-hidden="true">&gt;</span>
        <label htmlFor="q" className="sr-only">Describe your laptop problem</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={!q}
          placeholder="e.g. my ThinkPad X1 Carbon keyboard has dead keys" autoComplete="off" maxLength={1000} />
        <button className="btn btn-primary btn-sm" disabled={loading || q.trim().length < 3}>{loading ? "Asking..." : "Ask"}</button>
      </form>

      <div className="row-between" style={{ marginTop: 14 }}>
        <div className="chip-row">
          {EXAMPLES.map((ex) => <button key={ex} className="chip" onClick={() => ask(ex)}>{ex}</button>)}
        </div>
        <button className={`chip ${location.loc ? "active" : ""}`} onClick={location.loc ? location.clear : location.ask}>
          {location.status === "asking" ? "Locating..." : location.loc ? "Using your location" : "Use my location"}
        </button>
      </div>
      {location.status === "denied" && <p className="xs faint" style={{ marginTop: 8 }}>Location blocked. Shops are ranked by rating instead.</p>}

      {loading && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="row" aria-live="polite"><i className="spinner" /> <span className="muted small">Searching repair guides and shops...</span></div>
        </div>
      )}

      <div style={{ marginTop: 24 }}><ErrorBox error={error} onRetry={() => ask()} /></div>

      {!loading && !result && !error && (
        <div className="card" style={{ marginTop: 8 }}>
          <h3 className="h3" style={{ marginBottom: 8 }}>Tips for better results</h3>
          <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
            <li>Mention your laptop model if you know it (for example "Dell XPS 13").</li>
            <li>Describe what is happening, like "only charges at an angle".</li>
            <li>Click "Use my location" to sort shops by distance.</li>
          </ul>
        </div>
      )}

      {result && (
        <div className="assist-grid">
          <div className="stack">
            {!result.rag_available && (
              <div className="notice notice-amber" role="status">
                The repair assistant is offline right now, so there's no guide answer. Matching shops are still listed.
              </div>
            )}
            <div className="card">
              <div className="card-head">
                <span className="eyebrow">Answer</span>
                <span className={`badge ${result.mode === "llm" ? "badge-lime" : result.mode === "unavailable" ? "badge-amber" : ""}`}>
                  {MODE_LABEL[result.mode] || result.mode}
                </span>
              </div>
              <div className="answer">{result.answer}</div>
              <div className="answer-meta" style={{ marginTop: 16 }}>
                <span>answered in {result.time_to_answer_ms} ms</span>
                {result.fault_label && <span>fault: <span className="lime">{result.fault_label}</span></span>}
                <span>{result.guides.length} source{result.guides.length === 1 ? "" : "s"}</span>
              </div>
              {result.rag_available && <div style={{ marginTop: 16 }}><Feedback key={result.query_id} result={result} /></div>}
            </div>

            {result.guides.length > 0 && (
              <div className="stack-sm">
                <span className="eyebrow">Sources</span>
                {result.guides.map((g, i) => <SourceCard key={g.source_file} guide={g} index={i} />)}
              </div>
            )}
            {!result.found && result.rag_available && (
              <div className="notice notice-dashed">
                No guide matched closely enough. Try describing the symptom differently, or <Link className="lime" to="/hub">browse all guides</Link>.
              </div>
            )}
          </div>

          <aside className="stack">
            {result.device && (
              <div className="card card-accent">
                <span className="eyebrow">Reparability score</span>
                <div className="row" style={{ gap: 18, margin: "12px 0 16px", flexWrap: "nowrap" }}>
                  <ScoreGauge score={result.device.reparability.score} small />
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/devices/${result.device.id}`} className="card-title">{result.device.name}</Link>
                    <div className="xs faint mono">{result.device.reparability.guide_count} guides | {result.device.reparability.parts_in_stock} parts in stock</div>
                  </div>
                </div>
                {result.device.reparability.score !== null && <ScoreBreakdown rep={result.device.reparability} />}
              </div>
            )}
            <div className="row-between">
              <span className="eyebrow">{result.fault_label ? `Shops for ${result.fault_label.toLowerCase()} repair` : "Repair shops"}</span>
              <Link className="small lime" to={`/shops${result.fault_category ? `?fault=${result.fault_category}` : ""}`}>View all</Link>
            </div>
            {result.shops.length === 0 && <div className="empty"><strong>No verified shops yet</strong>Check back soon.</div>}
            {result.shops.map((s) => (
              <ShopCard key={s.id} shop={s} fault={result.fault_category}>
                <Link className="btn btn-primary btn-sm" to={requestLink(s, result)}>Request repair</Link>
              </ShopCard>
            ))}
          </aside>
        </div>
      )}
    </div>
  );
}
