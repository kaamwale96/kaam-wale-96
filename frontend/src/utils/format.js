import { t } from "../i18n";

export function rateText(rate) {
  if (!rate || !rate.amount) return "";
  return `₹${rate.amount.toLocaleString("en-IN")} ${t(rate.unit)}`;
}

export const telLink = (phone) => `tel:+91${phone}`;

export const waLink = (phone, message) =>
  `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
export const RATE_UNITS = ["per_day", "per_hour", "per_month", "per_visit", "per_job"];