import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { homeFor, useAuth } from "../lib/auth.jsx";
import { timeAgo } from "../lib/format.js";

const NAV = [
  { to: "/assist", label: "Assistant" },
  { to: "/shops", label: "Shops" },
  { to: "/hub", label: "Parts & guides" },
  { to: "/devices", label: "Reparability" },
  { to: "/impact", label: "Impact" },
  { to: "/track", label: "Track" },
  { to: "/about", label: "About" },
];

const ROLE_NAV = {
  owner: { to: "/repairs", label: "My repairs" },
  shop_staff: { to: "/shop", label: "Shop console" },
  admin: { to: "/admin", label: "Admin" },
};

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
    const k = (e) => { if (e.key === "Escape") onOutside(); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [ref, onOutside]);
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread_count: 0, items: [] });
  const ref = useRef(null);
  const navigate = useNavigate();
  useClickOutside(ref, () => setOpen(false));

  const load = () => api("/api/notifications").then(setData).catch(() => {});
  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // refresh every 30 s
    return () => clearInterval(t);
  }, []);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.is_read) await api(`/api/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
    load();
    if (n.link) navigate(n.link);
  };

  return (
    <div className="dropdown" ref={ref}>
      <button className="icon-btn" aria-label={`Notifications, ${data.unread_count} unread`} aria-expanded={open}
        onClick={() => { setOpen((o) => !o); if (!open) load(); }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {data.unread_count > 0 && <span className="dot">{data.unread_count > 9 ? "9+" : data.unread_count}</span>}
      </button>
      {open && (
        <div className="dropdown-panel">
          <div className="dropdown-head">
            <span className="small" style={{ fontWeight: 600 }}>Notifications</span>
            {data.unread_count > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => api("/api/notifications/read-all", { method: "POST" }).then(load)}>
                Mark all read
              </button>
            )}
          </div>
          <div className="dropdown-list">
            {data.items.length === 0 && <p className="small faint" style={{ padding: 16 }}>Nothing yet.</p>}
            {data.items.map((n) => (
              <button key={n.id} className={`dropdown-item ${n.is_read ? "" : "unread"}`} onClick={() => openItem(n)}>
                {n.message}
                <time>{timeAgo(n.created_at)}</time>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  useClickOutside(ref, () => setOpen(false));
  const roleName = { owner: "device owner", shop_staff: "shop staff", admin: "admin" }[user.role];
  return (
    <div className="dropdown" ref={ref}>
      <button className="icon-btn" style={{ width: "auto", padding: "0 12px", gap: 8 }} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="small">{user.name.split(" ")[0]}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="dropdown-panel" style={{ width: 240 }}>
          <div style={{ padding: 16, borderBottom: "1px solid var(--line-soft)" }}>
            <strong className="small">{user.name}</strong>
            <div className="xs faint">{user.email}</div>
            <span className="badge badge-outline-lime" style={{ marginTop: 8 }}>{roleName}</span>
          </div>
          <Link className="dropdown-item" to={homeFor(user)} onClick={() => setOpen(false)}>{ROLE_NAV[user.role].label}</Link>
          <button className="dropdown-item" onClick={() => { logout(); setOpen(false); navigate("/"); }}>Log out</button>
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  const links = user ? [...NAV, ROLE_NAV[user.role]] : NAV;
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <Link to="/" className="brand" aria-label="Smart R2R Portal home">
          <span className="brand-mark">R2R</span>
          <span className="brand-name">Smart R2R Portal</span>
        </Link>
        <nav className={`topnav ${open ? "open" : ""}`} aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `topnav-link ${isActive ? "active" : ""}`}>{l.label}</NavLink>
          ))}
          {!user && <NavLink to="/login" className="topnav-link mobile-only">Log in</NavLink>}
        </nav>
        <div className="topbar-actions">
          {user ? (
            <>
              <NotificationBell />
              <AccountMenu />
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm hide-sm">Log in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
            </>
          )}
          <button className="menu-toggle" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span /><span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <div className="footer-logo">Smart R2R Portal</div>
          <p className="footer-text">UCS503P Course Project, Thapar Institute of Engineering and Technology</p>
          <p className="xs muted" style={{ marginTop: 4 }}>Made by Punya Chhabra, Arnav Gupta and Kaushik Jindal</p>
          <p className="xs faint" style={{ marginTop: 10 }}>© 2026 Smart R2R Portal. Repair guides from iFixit (CC BY-NC-SA).</p>
        </div>
        <div className="footer-links">
          <Link to="/about">About</Link>
          <Link to="/design-system">Style guide</Link>
          <Link to="/impact">Impact</Link>
          <a href="https://github.com/Pcxlit/Smart-R2R-Portal" target="_blank" rel="noreferrer">GitHub</a>
          <a href="https://righttorepairindia.gov.in" target="_blank" rel="noreferrer">Right to Repair India</a>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="app-bg">
      <a href="#main" className="sr-only">Skip to content</a>
      <Topbar />
      <main id="main"><Outlet /></main>
      <Footer />
    </div>
  );
}

/** Only lets in users with one of `roles`; sends others to log in. */
export function RequireRole({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="wrap page"><div className="spinner" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!roles.includes(user.role)) {
    return (
      <div className="wrap page">
        <div className="empty">
          <strong>This page is for {roles.map((r) => r.replace("_", " ")).join(" / ")} accounts</strong>
          You're logged in as {user.email}. <Link className="lime" to={homeFor(user)}>Go to your page</Link>
        </div>
      </div>
    );
  }
  return children;
}
