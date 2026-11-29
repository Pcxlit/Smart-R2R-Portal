import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

/** Load data from the API. Re-runs when `deps` change; `reload()` refetches. */
export function useApi(path, params, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params || {});
  useEffect(() => {
    if (!path) { setState({ data: null, error: null, loading: false }); return; }
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { params })
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, tick, ...deps]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) };
}

/** Adds .visible to elements with .reveal as they scroll into view. */
export function useReveal(deps = []) {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal:not(.visible)");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Browser location, asked for only when the user clicks. */
export function useLocation2() {
  const [loc, setLoc] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | asking | ok | denied | unavailable
  const ask = useCallback(() => {
    if (!navigator.geolocation) { setStatus("unavailable"); return; }
    setStatus("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }); setStatus("ok"); },
      () => setStatus("denied"),
      { timeout: 10000, maximumAge: 600000 },
    );
  }, []);
  const clear = useCallback(() => { setLoc(null); setStatus("idle"); }, []);
  return { loc, status, ask, clear, setLoc };
}

/** Run an async action with a busy flag and an error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true; // reset on remount (React StrictMode mounts twice in dev)
    return () => { mounted.current = false; };
  }, []);
  const run = useCallback(async (fn) => {
    setBusy(true); setError("");
    try { return await fn(); }
    catch (e) { if (mounted.current) setError(e.message || "Something went wrong"); return undefined; }
    finally { if (mounted.current) setBusy(false); }
  }, []);
  return { busy, error, setError, run };
}
