const rand = () =>
  (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`).slice(0, 40);

// ek browser ki anonymous ID (koi naam ya number nahi)
export function getVid() {
  try {
    let v = localStorage.getItem("vid");
    if (!v) {
      v = rand();
      localStorage.setItem("vid", v);
    }
    return v;
  } catch {
    return rand();
  }
}

export const getSrc = () => {
  try { return sessionStorage.getItem("src") || null; } catch { return null; }
};

// Admin khud site dekhe to visit, scan aur click count nahi hone chahiye
export const isAdminSession = () => {
  try { return !!localStorage.getItem("adminToken"); } catch { return false; }
};