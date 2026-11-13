export const PHONE_RE = /^[6-9]\d{9}$/;
export const RATE_UNITS = ["per_day", "per_hour", "per_month", "per_visit", "per_job"];
export const REPORT_TYPES = ["wrong_number", "extra_money", "work_not_done", "other"];
export const EVENT_TYPES = ["call", "whatsapp", "share"];
export const SLUG_RE = /^[a-z0-9-]{1,50}$/;

export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function parseRate(r) {
  if (!r) return undefined;
  const amount = Number(r.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) return undefined;
  if (!RATE_UNITS.includes(r.unit)) return undefined;
  return { amount, unit: r.unit };
}

// "" = link nahi diya, null = link galat, warna saaf link
export function cleanLink(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  return s.length <= 300 && /^(https?:\/\/|tel:\+?\d)/i.test(s) ? s : null;
}