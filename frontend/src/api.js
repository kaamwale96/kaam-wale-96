const BASE = import.meta.env.VITE_API_URL;

export async function api(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.msg || "error");
  }
  return res.json();
}