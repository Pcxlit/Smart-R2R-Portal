import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

// Reference data from GET /api/meta (fault categories, request states).
// A fallback keeps the UI usable if the backend is briefly unreachable.
const FALLBACK = {
  fault_categories: [],
  statuses: [],
  shop_transitions: {},
  owner_cancellable: [],
  stale_hours: 48,
};

const MetaContext = createContext(FALLBACK);

export function MetaProvider({ children }) {
  const [meta, setMeta] = useState(FALLBACK);
  useEffect(() => {
    api("/api/meta").then(setMeta).catch(() => {});
  }, []);
  return <MetaContext.Provider value={meta}>{children}</MetaContext.Provider>;
}

export function useMeta() {
  const meta = useContext(MetaContext);
  const faultLabel = (id) => meta.fault_categories.find((f) => f.id === id)?.label || id;
  const statusLabel = (id) => meta.statuses.find((s) => s.id === id)?.label || id;
  return { ...meta, faultLabel, statusLabel };
}
