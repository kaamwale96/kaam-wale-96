import { t } from "../i18n";

export function rateText(rate) {
  if (!rate || !rate.amount) return "";
  return `₹${rate.amount.toLocaleString("en-IN")} ${t(rate.unit)}`;
}

export const telLink = (phone) => `tel:+91${phone}`;

export const waLink = (phone, message) =>
  `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;

export const RATE_UNITS = ["per_day", "per_hour", "per_month", "per_visit", "per_job"];

// Cloudinary ka chhota thumbnail. SIRF 200 aur 400 size use karo
// (baad me Cloudinary ki "strict transformations" me inhi do ko allow karenge)
export const thumb = (url, size = 200) =>
  url ? url.replace("/upload/", `/upload/c_fill,g_auto,w_${size},h_${size},f_auto,q_auto/`) : "";