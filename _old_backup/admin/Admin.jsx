import { useState } from "react";
import { adminApi, getToken, logout } from "./adminApi";
import AdminPanel from "./AdminPanel";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await adminApi("/login", { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("adminToken", r.token);
      localStorage.setItem("adminName", r.name);
      onLogin();
    } catch (ex) {
      setErr(ex.message === "Failed to fetch" ? "Server se connect nahi hua" : ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h1 className="title">Admin Login</h1>
      <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
      <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "..." : "Login"}</button>
    </form>
  );
}

export default function Admin() {
  const [authed, setAuthed] = useState(!!getToken());
  return authed
    ? <AdminPanel onLogout={() => { logout(); setAuthed(false); }} />
    : <Login onLogin={() => setAuthed(true)} />;
}