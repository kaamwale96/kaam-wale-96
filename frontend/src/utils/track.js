import { getSrc, isAdminSession } from "./session";

const BASE = import.meta.env.VITE_API_URL;

const post = (body) =>
  fetch(`${BASE}/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true, // page chhodkar call app khule tab bhi request jaye
  }).catch(() => {});

export function trackEvent(type, workerId) {
  if (!isAdminSession()) post({ type, workerId, src: getSrc() });
}

export function trackAd(bannerId) {
  if (!isAdminSession()) post({ type: "ad", bannerId });
}