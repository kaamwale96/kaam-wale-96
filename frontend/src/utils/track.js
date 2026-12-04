import { getSrc, getVid, isAdminSession } from "./session";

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

// Ad par click (har click)
export function trackAd(bannerId) {
  if (!isAdminSession()) post({ type: "ad", bannerId, vid: getVid() });
}

// Ad dikha: ek session me ek banner ek hi baar gina jata hai
export function trackAdView(bannerId) {
  if (isAdminSession()) return;
  const key = `adv:${bannerId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* ignore */ }
  post({ type: "ad_view", bannerId });
}