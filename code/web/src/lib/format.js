export const inr = (n) =>
  n === null || n === undefined ? "-" : "₹" + Number(n).toLocaleString("en-IN");

export function timeAgo(iso) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

export const date = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

export const km = (d) => (d === null || d === undefined ? null : d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);

export const pct = (x, digits = 0) => (x === null || x === undefined ? "-" : `${(x * 100).toFixed(digits)}%`);
