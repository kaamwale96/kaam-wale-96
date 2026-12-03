const BASE = import.meta.env.VITE_API_URL;

// Login wala token bhejkar file download karta hai (seedha link se nahi ho sakta)
export async function downloadAuth(path, filename) {
  const res = await fetch(`${BASE}/admin${path}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("adminToken")}` },
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    const err = new Error(d.msg || "error");
    err.status = res.status;
    throw err;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}