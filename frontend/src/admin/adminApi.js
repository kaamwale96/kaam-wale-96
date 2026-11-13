const BASE = import.meta.env.VITE_API_URL;

export const getToken = () => localStorage.getItem("adminToken");
export const getName = () => localStorage.getItem("adminName") || "";

export const logout = () => {
  localStorage.removeItem("adminToken");
  localStorage.removeItem("adminName");
};

export async function adminApi(path, options = {}) {
  const method = options.method || "GET";
  const res = await fetch(`${BASE}/admin${path}`, {
    ...options,
    body: options.body ?? (method === "GET" ? undefined : "{}"),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
      ...options.headers,
    },
  });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== "/login") {
    logout();
    window.location.href = "/admin";
    throw new Error("Login expire ho gaya");
  }
  if (!res.ok) throw new Error(data.msg || "error");
  return data;
}