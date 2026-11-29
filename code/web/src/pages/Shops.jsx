import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Empty, ErrorBox, FaultSelect, Field, Loading, PageHead, Pager, ShopCard, Stars, Updated,
} from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { date, inr } from "../lib/format.js";
import { useApi, useLocation2 } from "../lib/hooks.js";

export function ShopDirectory() {
  const [params, setParams] = useSearchParams();
  const location = useLocation2();
  const get = (k, d = "") => params.get(k) ?? d;
  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === "" || v === null || v === undefined ? next.delete(k) : next.set(k, v)));
    if (!("page" in patch)) next.delete("page");
    setParams(next, { replace: true });
  };

  const [q, setQ] = useState(get("q"));
  useEffect(() => {
    const t = setTimeout(() => { if (q !== get("q")) set({ q }); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // Location lives in the URL so results are shareable.
  useEffect(() => {
    if (location.loc) set({ lat: location.loc.lat, lng: location.loc.lng, sort: "distance" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.loc]);

  const hasLoc = get("lat") && get("lng");
  const page = Number(get("page", "1"));
  const query = {
    q: get("q"), fault: get("fault"), max_price: get("max_price"), min_rating: get("min_rating"),
    lat: get("lat"), lng: get("lng"), max_distance_km: hasLoc ? get("max_distance_km") : "",
    sort: get("sort", "rating"), page, page_size: 10,
  };
  const { data, error, loading, reload } = useApi("/api/shops", query);

  return (
    <div className="wrap page">
      <PageHead title="Repair Shops">
        All shops listed here are verified by our admin team. Prices are shown upfront.
      </PageHead>

      <div className="split-wide">
        <aside className="card filters stack" aria-label="Filters">
          <Field label="search">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Shop name or area" />
          </Field>
          <Field label="repair needed">
            <FaultSelect includeAll value={get("fault")} onChange={(v) => set({ fault: v })} />
          </Field>
          <Field label="max price (₹)">
            <input className="input" type="number" min="0" step="100" value={get("max_price")} onChange={(e) => set({ max_price: e.target.value })} placeholder="Any" />
          </Field>
          <Field label="minimum rating">
            <select className="select" value={get("min_rating")} onChange={(e) => set({ min_rating: e.target.value })}>
              <option value="">Any</option>
              <option value="3">3★ and up</option>
              <option value="4">4★ and up</option>
              <option value="4.5">4.5★ and up</option>
            </select>
          </Field>
          <div className="field">
            <span className="field-label">distance</span>
            {hasLoc ? (
              <>
                <select className="select" value={get("max_distance_km")} onChange={(e) => set({ max_distance_km: e.target.value })}>
                  <option value="">Any distance</option>
                  <option value="2">Within 2 km</option>
                  <option value="5">Within 5 km</option>
                  <option value="10">Within 10 km</option>
                  <option value="25">Within 25 km</option>
                </select>
                <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", padding: 0 }}
                  onClick={() => { location.clear(); set({ lat: "", lng: "", max_distance_km: "", sort: get("sort") === "distance" ? "rating" : get("sort") }); }}>
                  Stop using location
                </button>
              </>
            ) : (
              <button className="btn btn-outline btn-sm" onClick={location.ask}>
                {location.status === "asking" ? "Locating..." : "Use my location"}
              </button>
            )}
            {location.status === "denied" && <span className="field-hint">Location was blocked by the browser.</span>}
          </div>
          <Field label="sort by">
            <select className="select" value={get("sort", "rating")} onChange={(e) => set({ sort: e.target.value })}>
              <option value="rating">Best rated</option>
              <option value="price">Lowest price</option>
              <option value="distance" disabled={!hasLoc}>Nearest{hasLoc ? "" : " (needs location)"}</option>
            </select>
          </Field>
        </aside>

        <section aria-live="polite">
          <ErrorBox error={error} onRetry={reload} />
          {loading && !data && <Loading lines={5} />}
          {data && (
            <>
              <p className="mono xs faint" style={{ marginBottom: 12 }}>{data.total} verified shop{data.total === 1 ? "" : "s"}</p>
              {data.items.length === 0 ? (
                <Empty title="No shops match these filters">Try a higher price limit or a wider distance.</Empty>
              ) : (
                <div className="stack">
                  {data.items.map((s) => (
                    <ShopCard key={s.id} shop={s} fault={get("fault")}>
                      <div className="row">
                        <Link className="btn btn-primary btn-sm" to={`/request/new?shop=${s.id}${get("fault") ? `&fault=${get("fault")}` : ""}`}>Request repair</Link>
                        <Link className="btn btn-outline btn-sm" to={`/shops/${s.id}`}>Prices &amp; reviews</Link>
                      </div>
                    </ShopCard>
                  ))}
                </div>
              )}
              <Pager page={page} pageSize={10} total={data.total} onPage={(p) => set({ page: p })} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export function ShopDetail() {
  const { id } = useParams();
  const { data: shop, error, loading } = useApi(`/api/shops/${id}`);
  const { data: reviews } = useApi(`/api/shops/${id}/reviews`, { page_size: 20 });
  if (loading) return <div className="wrap page"><Loading /></div>;
  if (error) return <div className="wrap page"><ErrorBox error={error} /></div>;

  return (
    <div className="wrap page">
      <Link to="/shops" className="small faint">Back to shops</Link>
      <div className="row-between" style={{ margin: "14px 0 28px", alignItems: "flex-end" }}>
        <div>
          <div className="row">
            <h1 style={{ fontSize: "var(--text-2xl)" }}>{shop.name}</h1>
            {shop.verified ? <span className="badge badge-lime">Verified</span> : <span className="badge badge-amber">{shop.verification_status}</span>}
          </div>
          <div style={{ marginTop: 8 }}><Stars value={shop.rating} count={shop.review_count} /></div>
        </div>
        {shop.verified && <Link className="btn btn-primary" to={`/request/new?shop=${shop.id}`}>Request a repair</Link>}
      </div>

      <div className="split">
        <div className="stack-lg">
          {shop.description && <p className="muted">{shop.description}</p>}
          <div>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <span className="eyebrow">Prices</span>
              <Updated iso={shop.updated_at} />
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Repair</th><th className="num">Price</th><th className="num">Turnaround</th><th /></tr></thead>
                <tbody>
                  <tr><td><strong>Diagnosis</strong></td><td className="num">{inr(shop.base_price)}</td><td className="num">-</td><td /></tr>
                  {shop.services.map((s) => (
                    <tr key={s.fault_category}>
                      <td><strong>{s.label}</strong></td>
                      <td className="num lime">{inr(s.price_inr)}</td>
                      <td className="num">{s.turnaround_days ? `${s.turnaround_days} day${s.turnaround_days > 1 ? "s" : ""}` : "-"}</td>
                      <td className="num">{shop.verified && <Link className="xs lime" to={`/request/new?shop=${shop.id}&fault=${s.fault_category}`}>Book</Link>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="xs faint" style={{ marginTop: 8 }}>Final cost is confirmed by the shop after diagnosis and shown in your tracking page.</p>
          </div>
          <div>
            <span className="eyebrow">Reviews</span>
            <div className="stack" style={{ marginTop: 12 }}>
              {reviews?.items.length === 0 && <Empty title="No reviews yet">Reviews appear after completed repairs.</Empty>}
              {reviews?.items.map((r, i) => (
                <div key={i} className="card card-tight">
                  <div className="row-between">
                    <Stars value={r.rating} />
                    <span className="mono xs faint">{r.owner_name} | {date(r.created_at)}</span>
                  </div>
                  {r.comment && <p className="small muted" style={{ marginTop: 8 }}>{r.comment}</p>}
                  {r.device_name && <p className="xs faint mono" style={{ marginTop: 6 }}>{r.device_name}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
        <aside className="card stack-sm">
          <span className="eyebrow">Contact</span>
          <p className="small">{shop.address}</p>
          {shop.opening_hours && <p className="small muted">{shop.opening_hours}</p>}
          <a className="small lime" href={`tel:${shop.phone.replace(/\s/g, "")}`}>{shop.phone}</a>
          {shop.email && <a className="small muted" href={`mailto:${shop.email}`}>{shop.email}</a>}
          <a className="btn btn-outline btn-sm" style={{ marginTop: 10 }} target="_blank" rel="noreferrer"
            href={`https://www.openstreetmap.org/?mlat=${shop.latitude}&mlon=${shop.longitude}#map=17/${shop.latitude}/${shop.longitude}`}>
            Open map
          </a>
        </aside>
      </div>
    </div>
  );
}

export function NewRequest() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const shopId = params.get("shop");
  const { data: shop, error: shopError } = useApi(shopId ? `/api/shops/${shopId}` : null);
  const [form, setForm] = useState({
    device_name: params.get("device") || "",
    fault_category: params.get("fault") || "",
    description: params.get("desc") || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const price = shop?.services.find((s) => s.fault_category === form.fault_category)?.price_inr;

  if (user && user.role !== "owner") {
    return <div className="wrap page"><Empty title="Repair requests are made from a device-owner account">You're logged in as {user.role.replace("_", " ")}.</Empty></div>;
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const body = {
        shop_id: Number(shopId), ...form,
        ...(params.get("device_id") ? { device_id: Number(params.get("device_id")) } : {}),
        ...(params.get("query") ? { query_id: Number(params.get("query")) } : {}),
      };
      const req = await api("/api/requests", { method: "POST", body });
      navigate(`/repairs/${req.tracking_id}?new=1`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!shopId) return <div className="wrap page"><Empty title="Choose a shop first"><Link className="lime" to="/shops">Browse verified shops</Link></Empty></div>;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <PageHead title="New Repair Request">
        Fill in the details below. The shop will confirm the job and the final price.
      </PageHead>
      <ErrorBox error={shopError} />
      {shop && (
        <div className="card card-tight row-between" style={{ marginBottom: 20 }}>
          <div>
            <div className="xs faint">Shop</div>
            <strong>{shop.name}</strong>
            <div className="xs muted">{shop.address}</div>
          </div>
          <div className="price">
            <strong>{inr(price ?? shop.base_price)}</strong>
            <span>{price ? "listed price" : "diagnosis fee"}</span>
          </div>
        </div>
      )}
      <form className="card stack" onSubmit={submit}>
        {!user && (
          <div className="notice notice-lime">
            <span>You'll need an account to track the repair. <Link className="lime" to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>Log in</Link> or <Link className="lime" to={`/register?next=${encodeURIComponent(location.pathname + location.search)}`}>sign up</Link> first.</span>
          </div>
        )}
        <Field label="laptop model" hint="As written on the sticker underneath, if you can.">
          <input className="input" required minLength={2} maxLength={200} value={form.device_name}
            onChange={(e) => setForm({ ...form, device_name: e.target.value })} placeholder="e.g. Lenovo ThinkPad X1 Carbon (6th Gen)" />
        </Field>
        <Field label="what needs fixing">
          <FaultSelect required value={form.fault_category} onChange={(v) => setForm({ ...form, fault_category: v })} />
        </Field>
        <Field label="describe the problem">
          <textarea className="textarea" required minLength={5} maxLength={3000} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="When did it start? Any drops or spills? What have you tried?" />
        </Field>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="row">
          <button className="btn btn-primary" disabled={busy || !user || !form.fault_category}>{busy ? "Sending..." : "Send request"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
