import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Empty, ErrorBox, FaultSelect, Field, Loading, PageHead, Pager, RepairProgress, StaleBadge, StatusBadge,
} from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { inr, timeAgo } from "../lib/format.js";
import { useAction, useApi, useLocation2 } from "../lib/hooks.js";
import { useMeta } from "../lib/meta.jsx";
import { useToast } from "../lib/toast.jsx";
import { Timeline } from "./Repairs.jsx";

/* Job update panel (used in list and detail) */

function JobUpdate({ job, onUpdated }) {
  const { statusLabel } = useMeta();
  const [status, setStatus] = useState(job.allowed_next[0] || "");
  const [estimate, setEstimate] = useState(job.estimated_cost ?? "");
  const [final, setFinal] = useState(job.final_cost ?? "");
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const toast = useToast();
  useEffect(() => { setStatus(job.allowed_next[0] || ""); }, [job.status, job.allowed_next]);

  if (!job.allowed_next.length) return <p className="small faint">This job is closed.</p>;
  const needsFinal = status === "completed";
  const submit = (withStatus) => run(async () => {
    const body = { note };
    if (withStatus) body.status = status;
    if (estimate !== "" && Number(estimate) !== job.estimated_cost) body.estimated_cost = Number(estimate);
    if (final !== "" && Number(final) !== job.final_cost) body.final_cost = Number(final);
    const updated = await api(`/api/requests/${job.tracking_id}/status`, { method: "PATCH", body });
    toast(withStatus ? `${updated.tracking_id} updated to ${statusLabel(updated.status)}` : "Cost updated");
    setNote("");
    onUpdated(updated);
  });

  return (
    <div className="stack-sm">
      <div className="grid-3" style={{ gap: 10 }}>
        <Field label="move to">
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {job.allowed_next.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
        </Field>
        <Field label="estimate (₹)">
          <input className="input" type="number" min="0" value={estimate} onChange={(e) => setEstimate(e.target.value)} />
        </Field>
        <Field label={needsFinal ? "final cost (₹) *" : "final cost (₹)"}>
          <input className="input" type="number" min="0" value={final} onChange={(e) => setFinal(e.target.value)} />
        </Field>
      </div>
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the owner (optional)" maxLength={1000} aria-label="Note" />
      {error && <div className="form-error">{error}</div>}
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={busy || !status} onClick={() => submit(true)}>
          {busy ? "Saving..." : `Mark as ${statusLabel(status).toLowerCase()}`}
        </button>
        <button className="btn btn-outline btn-sm" disabled={busy || (estimate === (job.estimated_cost ?? "") && final === (job.final_cost ?? "") && !note)}
          onClick={() => submit(false)}>Save cost / note only</button>
      </div>
    </div>
  );
}

function JobsTab() {
  const [state, setState] = useState("open");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const params = state === "stale" ? { state: "open", stale_only: true } : { state };
  const { data, error, loading, reload, setData } = useApi("/api/requests/shop", { ...params, page, page_size: 15 });
  const replace = (job) => setData({ ...data, items: data.items.map((j) => (j.tracking_id === job.tracking_id ? job : j)) });
  return (
    <>
      <div className="chip-row" style={{ marginBottom: 16 }}>
        {[["open", "Open"], ["stale", "Needs update"], ["closed", "Closed"]].map(([v, l]) => (
          <button key={v} className={`chip ${state === v ? "active" : ""}`} onClick={() => { setState(v); setPage(1); }}>{l}</button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <Loading />}
      {data && data.items.length === 0 && <Empty title={state === "stale" ? "Everything is up to date" : "No jobs here"}>New requests appear here and in your notifications.</Empty>}
      <div className="stack">
        {data?.items.map((j) => (
          <div key={j.tracking_id} className={`card ${j.status === "submitted" ? "card-accent" : ""}`}>
            <div className="row-between">
              <div className="row">
                <Link className="mono lime" to={`/shop/jobs/${j.tracking_id}`}>{j.tracking_id}</Link>
                <StatusBadge status={j.status} />
                <StaleBadge req={j} />
              </div>
              <span className="mono xs faint">updated {timeAgo(j.last_updated)}</span>
            </div>
            <div className="row-between" style={{ marginTop: 10 }}>
              <div>
                <strong>{j.device_name}</strong> <span className="muted small">· {j.fault_label}</span>
                <p className="small muted" style={{ marginTop: 4 }}>{j.description}</p>
                {j.owner && <p className="xs faint mono" style={{ marginTop: 4 }}>{j.owner.name}{j.owner.phone ? ` | ${j.owner.phone}` : ""}</p>}
              </div>
              <span className="mono">{inr(j.final_cost ?? j.estimated_cost)}</span>
            </div>
            {j.allowed_next.length > 0 && (
              open === j.tracking_id ? (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line-soft)" }}>
                  <JobUpdate job={j} onUpdated={(u) => { replace(u); setOpen(null); }} />
                </div>
              ) : (
                <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => setOpen(j.tracking_id)}>Update job</button>
              )
            )}
          </div>
        ))}
      </div>
      {data && <Pager page={page} pageSize={15} total={data.total} onPage={setPage} />}
    </>
  );
}

export function ShopJobDetail() {
  const { tid } = useParams();
  const { data: job, error, loading, setData, reload } = useApi(`/api/requests/${tid}`);
  if (loading && !job) return <div className="wrap page"><Loading /></div>;
  if (error) return <div className="wrap page"><ErrorBox error={error} onRetry={reload} /></div>;
  return (
    <div className="wrap page">
      <Link to="/shop" className="small faint">Back to jobs</Link>
      <div className="row-between" style={{ margin: "14px 0 8px" }}>
        <span className="tracking-id">{job.tracking_id}</span>
        <div className="row"><StatusBadge status={job.status} /><StaleBadge req={job} /></div>
      </div>
      <RepairProgress status={job.status} history={job.history} />
      <div className="split" style={{ marginTop: 24 }}>
        <div className="stack-lg">
          <div className="card stack">
            <span className="eyebrow">Update job</span>
            <JobUpdate job={job} onUpdated={setData} />
          </div>
          <div><span className="eyebrow">History</span><div style={{ marginTop: 14 }}><Timeline history={job.history} showActor /></div></div>
        </div>
        <aside className="card stack-sm">
          <span className="eyebrow">Job details</span>
          <strong>{job.device_name}</strong>
          <span className="small muted">{job.fault_label}</span>
          <p className="small muted">{job.description}</p>
          {job.owner && (
            <>
              <span className="eyebrow" style={{ marginTop: 12 }}>Customer</span>
              <span className="small">{job.owner.name}</span>
              {job.owner.phone && <a className="small lime" href={`tel:${job.owner.phone}`}>{job.owner.phone}</a>}
              <a className="small muted" href={`mailto:${job.owner.email}`}>{job.owner.email}</a>
            </>
          )}
          {job.review && <p className="small" style={{ marginTop: 12 }}>Review: <span className="lime">{"★".repeat(job.review.rating)}</span> {job.review.comment}</p>}
        </aside>
      </div>
    </div>
  );
}

/* Shop profile form */

const EMPTY_SHOP = {
  name: "", description: "", address: "", city: "Patiala", latitude: "", longitude: "",
  phone: "", email: "", opening_hours: "Mon-Sat 10:00-20:00", base_price: 200, services: [],
};

function ShopForm({ shop, onSaved }) {
  const isNew = !shop;
  const [form, setForm] = useState(() => (shop ? {
    ...EMPTY_SHOP, ...shop, email: shop.email || "",
    services: shop.services.map((s) => ({ fault_category: s.fault_category, price_inr: s.price_inr, turnaround_days: s.turnaround_days ?? "" })),
  } : EMPTY_SHOP));
  const { busy, error, run } = useAction();
  const location = useLocation2();
  const toast = useToast();
  useEffect(() => {
    if (location.loc) setForm((f) => ({ ...f, latitude: location.loc.lat, longitude: location.loc.lng }));
  }, [location.loc]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setService = (i, patch) => setForm({ ...form, services: form.services.map((s, j) => (i === j ? { ...s, ...patch } : s)) });

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const body = {
        ...form,
        latitude: Number(form.latitude), longitude: Number(form.longitude), base_price: Number(form.base_price || 0),
        email: form.email || null,
        services: form.services.filter((s) => s.fault_category).map((s) => ({
          fault_category: s.fault_category, price_inr: Number(s.price_inr || 0),
          turnaround_days: s.turnaround_days === "" ? null : Number(s.turnaround_days),
        })),
      };
      ["id", "rating", "review_count", "verified", "verification_status", "verification_note", "verified_at", "created_at",
        "updated_at", "documents", "staff", "price", "distance_km"].forEach((k) => delete body[k]);
      const saved = await api(isNew ? "/api/shops" : "/api/shops/mine", { method: isNew ? "POST" : "PUT", body });
      toast(isNew ? "Shop registered. Upload documents for verification." : "Listing saved");
      onSaved(saved);
    });
  };

  return (
    <form className="stack" onSubmit={submit}>
      <div className="grid-2">
        <Field label="shop name"><input className="input" required minLength={2} value={form.name} onChange={set("name")} /></Field>
        <Field label="phone"><input className="input" required minLength={5} value={form.phone} onChange={set("phone")} /></Field>
      </div>
      <Field label="description"><textarea className="textarea" style={{ minHeight: 80 }} maxLength={2000} value={form.description} onChange={set("description")} placeholder="What you repair, brands you specialise in..." /></Field>
      <div className="grid-2">
        <Field label="address"><input className="input" required minLength={3} value={form.address} onChange={set("address")} /></Field>
        <Field label="city"><input className="input" required minLength={2} value={form.city} onChange={set("city")} /></Field>
      </div>
      <div className="grid-3" style={{ alignItems: "end" }}>
        <Field label="latitude"><input className="input" required type="number" step="any" min="-90" max="90" value={form.latitude} onChange={set("latitude")} /></Field>
        <Field label="longitude"><input className="input" required type="number" step="any" min="-180" max="180" value={form.longitude} onChange={set("longitude")} /></Field>
        <button type="button" className="btn btn-outline" onClick={location.ask}>{location.status === "asking" ? "Locating..." : "Use current location"}</button>
      </div>
      <div className="grid-3">
        <Field label="email (optional)"><input className="input" type="email" value={form.email} onChange={set("email")} /></Field>
        <Field label="opening hours"><input className="input" maxLength={120} value={form.opening_hours} onChange={set("opening_hours")} /></Field>
        <Field label="diagnosis fee (₹)"><input className="input" type="number" min="0" value={form.base_price} onChange={set("base_price")} /></Field>
      </div>

      <div>
        <div className="row-between" style={{ marginBottom: 10 }}>
          <span className="field-label">repairs you offer, with upfront prices</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, services: [...form.services, { fault_category: "", price_inr: "", turnaround_days: "" }] })}>+ Add repair</button>
        </div>
        <div className="stack-sm">
          {form.services.length === 0 && <p className="xs faint">Add at least one repair so customers can find you by fault.</p>}
          {form.services.map((s, i) => (
            <div key={i} className="grid-4" style={{ gap: 8, alignItems: "center" }}>
              <FaultSelect value={s.fault_category} onChange={(v) => setService(i, { fault_category: v })} />
              <input className="input" type="number" min="0" required placeholder="Price ₹" value={s.price_inr} onChange={(e) => setService(i, { price_inr: e.target.value })} aria-label="Price" />
              <input className="input" type="number" min="0" max="90" placeholder="Days" value={s.turnaround_days} onChange={(e) => setService(i, { turnaround_days: e.target.value })} aria-label="Turnaround days" />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, services: form.services.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div><button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : isNew ? "Register shop" : "Save listing"}</button></div>
    </form>
  );
}

function Documents({ shop, onChange }) {
  const { busy, error, run } = useAction();
  const toast = useToast();
  const upload = (file) => run(async () => {
    const form = new FormData();
    form.append("file", file);
    await api("/api/shops/mine/documents", { method: "POST", form });
    toast("Document uploaded");
    onChange();
  });
  return (
    <div className="card stack-sm">
      <span className="eyebrow">Verification documents</span>
      <p className="small muted">Shop licence, GST certificate or ID proof. PDF, JPG or PNG, up to 5 MB. Only admins can see these.</p>
      {shop.documents.map((d) => (
        <div key={d.id} className="row-between small" style={{ padding: "6px 0", borderBottom: "1px solid var(--line-soft)" }}>
          <span>{d.original_name}</span><span className="mono xs faint">{timeAgo(d.uploaded_at)}</span>
        </div>
      ))}
      <label className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start", marginTop: 6 }}>
        {busy ? "Uploading..." : "Upload document"}
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only"
          onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ""; }} />
      </label>
      {error && <div className="form-error">{error}</div>}
    </div>
  );
}

function VerificationBanner({ shop }) {
  if (shop.verification_status === "approved") {
    return <div className="notice notice-lime">Verified. Your shop is listed in the directory.</div>;
  }
  if (shop.verification_status === "rejected") {
    return <div className="notice notice-amber"><div><strong>Not approved:</strong> {shop.verification_note}<br /><span className="xs">Fix the issue and save your listing to send it for review again.</span></div></div>;
  }
  return (
    <div className="notice notice-amber">
      Waiting for verification. Your shop isn't listed yet. {shop.documents.length === 0 ? "Upload at least one document so an admin can approve it." : "An admin will review your documents."}
    </div>
  );
}

/* Inventory */

function InventoryTab() {
  const { data: parts, error, loading, reload } = useApi("/api/parts/mine");
  const { fault_categories } = useMeta();
  const [form, setForm] = useState({ name: "", fault_category: "general", price_inr: "", quantity: 1, compatible_models: "", is_genuine: false });
  const [csvResult, setCsvResult] = useState(null);
  const add = useAction();
  const csv = useAction();
  const toast = useToast();

  const save = (p, patch) => api(`/api/parts/mine/${p.id}`, {
    method: "PUT",
    body: { name: p.name, device_id: p.device_id, compatible_models: p.compatible_models, fault_category: p.fault_category,
      price_inr: p.price_inr, quantity: p.quantity, is_genuine: p.is_genuine, source_url: p.source_url, ...patch },
  }).then(() => { toast("Saved"); reload(); }).catch((e) => toast(e.message, "error"));

  const template = async () => {
    const t = await api("/api/parts/mine/csv-template");
    const blob = new Blob([`${t.columns.join(",")}\n${t.example}\n`], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "parts_template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="stack-lg">
      <div className="grid-2">
        <form className="card stack-sm" onSubmit={(e) => {
          e.preventDefault();
          add.run(async () => {
            await api("/api/parts/mine", { method: "POST", body: { ...form, price_inr: Number(form.price_inr), quantity: Number(form.quantity) } });
            toast("Part added");
            setForm({ ...form, name: "", price_inr: "", compatible_models: "" });
            reload();
          });
        }}>
          <span className="eyebrow">Add a part</span>
          <input className="input" required minLength={2} placeholder="Part name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Part name" />
          <input className="input" placeholder="Fits (models)" value={form.compatible_models} onChange={(e) => setForm({ ...form, compatible_models: e.target.value })} aria-label="Compatible models" />
          <div className="grid-3" style={{ gap: 8 }}>
            <select className="select" value={form.fault_category} onChange={(e) => setForm({ ...form, fault_category: e.target.value })} aria-label="Category">
              {fault_categories.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <input className="input" type="number" min="0" required placeholder="₹" value={form.price_inr} onChange={(e) => setForm({ ...form, price_inr: e.target.value })} aria-label="Price" />
            <input className="input" type="number" min="0" required placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} aria-label="Quantity" />
          </div>
          <label className="check"><input type="checkbox" checked={form.is_genuine} onChange={(e) => setForm({ ...form, is_genuine: e.target.checked })} /> Genuine / OEM part</label>
          {add.error && <div className="form-error">{add.error}</div>}
          <button className="btn btn-primary btn-sm" disabled={add.busy}>Add part</button>
        </form>
        <div className="card stack-sm">
          <span className="eyebrow">Bulk upload (CSV)</span>
          <p className="small muted">Upload your whole stock list at once. Rows with an existing part name are updated, new names are added.</p>
          <div className="row">
            <label className="btn btn-outline btn-sm">
              {csv.busy ? "Uploading..." : "Choose CSV"}
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => {
                const f = e.target.files[0];
                e.target.value = "";
                if (!f) return;
                csv.run(async () => {
                  const fd = new FormData();
                  fd.append("file", f);
                  setCsvResult(await api("/api/parts/mine/csv", { method: "POST", form: fd }));
                  reload();
                });
              }} />
            </label>
            <button className="btn btn-ghost btn-sm" onClick={template}>Download template</button>
          </div>
          {csv.error && <div className="form-error">{csv.error}</div>}
          {csvResult && (
            <div className="log">
              <div className="log-line"><span className="log-code done">Done</span><span className="log-msg"><strong>{csvResult.created}</strong> added, <strong>{csvResult.updated}</strong> updated</span></div>
              {csvResult.errors.map((er, i) => (
                <div className="log-line" key={i}><span className="log-code warn">Row {er.row}</span><span className="log-msg">{er.error}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !parts && <Loading />}
      {parts && parts.length === 0 && <Empty title="No parts listed">Parts you list appear in the public parts search and boost device repairability scores.</Empty>}
      {parts && parts.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Part</th><th>Category</th><th className="num">Price ₹</th><th className="num">Qty</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong>{p.is_genuine && <span className="badge badge-outline-lime" style={{ marginLeft: 8 }}>genuine</span>}<div className="xs faint">{p.compatible_models}</div></td>
                  <td>{p.fault_label}</td>
                  <td className="num"><input className="input" style={{ width: 96, padding: "6px 8px" }} type="number" min="0" defaultValue={p.price_inr} aria-label={`Price of ${p.name}`}
                    onBlur={(e) => Number(e.target.value) !== p.price_inr && save(p, { price_inr: Number(e.target.value) })} /></td>
                  <td className="num"><input className="input" style={{ width: 72, padding: "6px 8px" }} type="number" min="0" defaultValue={p.quantity} aria-label={`Quantity of ${p.name}`}
                    onBlur={(e) => Number(e.target.value) !== p.quantity && save(p, { quantity: Number(e.target.value) })} /></td>
                  <td className="mono xs">{timeAgo(p.updated_at)}</td>
                  <td className="num"><button className="btn btn-ghost btn-sm" onClick={() => api(`/api/parts/mine/${p.id}`, { method: "DELETE" }).then(() => { toast("Removed"); reload(); })}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* Console */

export default function ShopConsole() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "jobs";
  const { data: shop, error, loading, reload, setData } = useApi("/api/shops/mine");

  if (loading && !shop) return <div className="wrap page"><Loading /></div>;
  if (error && error.status !== 404) return <div className="wrap page"><ErrorBox error={error} onRetry={reload} /></div>;

  if (!shop) {
    return (
      <div className="wrap page" style={{ maxWidth: 900 }}>
        <PageHead title="Register Your Shop">
          Fill in your listing, then upload a document for verification. You'll appear in the directory once an admin approves you.
        </PageHead>
        <div className="card"><ShopForm onSaved={setData} /></div>
      </div>
    );
  }

  const tabs = [["jobs", "Jobs"], ["profile", "Listing & verification"], ["inventory", "Parts inventory"]];
  return (
    <div className="wrap page">
      <PageHead title={shop.name}
        actions={shop.verified && <Link className="btn btn-outline btn-sm" to={`/shops/${shop.id}`}>View public listing</Link>}>
        {shop.verified ? "Manage jobs, prices and stock." : null}
      </PageHead>
      {!shop.verified && <div style={{ marginBottom: 20 }}><VerificationBanner shop={shop} /></div>}
      <div className="tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? "active" : ""}`}
            onClick={() => setParams({ tab: id }, { replace: true })}>{label}</button>
        ))}
      </div>
      {tab === "jobs" && <JobsTab />}
      {tab === "profile" && (
        <div className="split">
          <div className="card"><ShopForm key={shop.updated_at} shop={shop} onSaved={setData} /></div>
          <div className="stack">
            <VerificationBanner shop={shop} />
            <Documents shop={shop} onChange={reload} />
          </div>
        </div>
      )}
      {tab === "inventory" && <InventoryTab />}
    </div>
  );
}
