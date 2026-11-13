import { api } from "../api";

export const adminCall = (path, method = "GET", body) =>
  api(`/admin${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

// token ke andar se role padhta hai (sirf dikhane ke liye; asli rok backend lagata hai)
export function adminRole() {
  try {
    const p = localStorage.getItem("adminToken").split(".")[1];
    return JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/"))).role;
  } catch {
    return null;
  }
}