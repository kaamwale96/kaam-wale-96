export const PHONE_RE = /^[6-9]\d{9}$/;
export const RATE_UNITS = ["per_day", "per_hour", "per_month", "per_visit", "per_job"];

export function parseRate(r) {
  if (!r) return undefined;
  const amount = Number(r.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) return undefined;
  if (!RATE_UNITS.includes(r.unit)) return undefined;
  return { amount, unit: r.unit };
}