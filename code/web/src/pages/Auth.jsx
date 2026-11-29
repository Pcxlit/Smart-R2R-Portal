import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Field } from "../components/ui.jsx";
import { homeFor, useAuth } from "../lib/auth.jsx";

function safeNext(params) {
  const next = params.get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function Login() {
  const { login, user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(params) || homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const u = await login(form.email, form.password);
      navigate(safeNext(params) || homeFor(u), { replace: true });
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="card card-cut auth-card stack" onSubmit={submit}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Log in</h1>
        <Field label="email"><input className="input" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="password"><input className="input" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
        <p className="small muted">New here? <Link className="lime" to={`/register${params.toString() ? `?${params}` : ""}`}>Create an account</Link></p>
      </form>
    </div>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "", email: "", password: "", phone: "",
    role: params.get("role") === "shop_staff" ? "shop_staff" : "owner",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(params) || homeFor(user)} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const u = await register({ ...form, phone: form.phone || null });
      navigate(safeNext(params) || homeFor(u), { replace: true });
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <form className="card card-cut auth-card stack" onSubmit={submit}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Create an account</h1>
        <fieldset className="role-pick" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label" style={{ marginBottom: 8 }}>I am a</legend>
          <label>
            <input type="radio" name="role" value="owner" checked={form.role === "owner"} onChange={set("role")} />
            <strong>Device owner</strong><span>Get repairs done, track them</span>
          </label>
          <label>
            <input type="radio" name="role" value="shop_staff" checked={form.role === "shop_staff"} onChange={set("role")} />
            <strong>Repair shop</strong><span>List my shop, take jobs</span>
          </label>
        </fieldset>
        <Field label="name"><input className="input" required maxLength={120} autoComplete="name" value={form.name} onChange={set("name")} /></Field>
        <Field label="email"><input className="input" type="email" required autoComplete="email" value={form.email} onChange={set("email")} /></Field>
        <Field label="phone (optional)" hint="Shown to the shop handling your repair."><input className="input" type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={set("phone")} /></Field>
        <Field label="password" hint="At least 8 characters."><input className="input" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set("password")} /></Field>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
        <p className="small muted">Already have one? <Link className="lime" to={`/login${params.toString() ? `?${params}` : ""}`}>Log in</Link></p>
      </form>
    </div>
  );
}
