import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import WorkerForm from "../components/WorkerForm";
import CategoryManager from "../components/CategoryManager";
import QrManager from "../components/QrManager";
import { adminCall, adminRole } from "../utils/adminCall";
import { rateText } from "../utils/format";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await api("/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("adminToken", r.token);
      onLogin();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h1 className="title">Admin Login</h1>
      <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <p className="err">{err}</p>}
      <button className="btn full">Login</button>
    </form>
  );
}

const WORKER_TABS = ["pending", "approved", "banned", "rejected"];

function Dashboard({ onLogout }) {
  const [tab, setTab] = useState("pending");
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState("");

  const isSuper = adminRole() === "superAdmin";
  const tabs = [
    ["pending", "Pending"],
    ["approved", "Live"],
    ["banned", "Banned"],
    ["rejected", "Rejected"],
    ["add", "+ Naya"],
    ...(isSuper ? [["cats", "Category"]] : []),
    ["qr", "QR"],
  ];

  const handleErr = useCallback(
    (e) => (e.status === 401 ? onLogout() : setMsg(e.message)),
    [onLogout]
  );

  const load = useCallback(() => {
    if (!WORKER_TABS.includes(tab)) return;
    setList(null);
    adminCall(`/workers?status=${tab}&q=${encodeURIComponent(q)}`)
      .then(setList)
      .catch(handleErr);
  }, [tab, q, handleErr]);

  useEffect(load, [load]);

  const act = async (id, action, body) => {
    setMsg("");
    try {
      await adminCall(`/workers/${id}/${action}`, "POST", body);
      load();
    } catch (e) {
      handleErr(e);
    }
  };

  const ban = (id) => {
    const reason = window.prompt("Ban ki wajah likho:");
    if (reason && reason.trim()) act(id, "ban", { reason });
  };

  const toggleVerified = async (w) => {
    try {
      await adminCall(`/workers/${w._id}`, "PATCH", { isVerified: !w.isVerified });
      load();
    } catch (e) {
      handleErr(e);
    }
  };

  const addWorker = async (payload) => {
    await adminCall("/workers", "POST", payload);
    setMsg("Worker jud gaya aur live hai ✔");
  };

  return (
    <>
      <div className="adm-top">
        <h1 className="title">Admin</h1>
        <button className="link" onClick={onLogout}>Logout</button>
      </div>

      <div className="tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={`tab ${tab === k ? "on" : ""}`} onClick={() => { setTab(k); setMsg(""); }}>
            {label}
          </button>
        ))}
      </div>

      {msg && <p className="ok">{msg}</p>}

      {tab === "add" && <WorkerForm onSubmit={addWorker} needConsent={false} />}
      {tab === "cats" && isSuper && <CategoryManager onError={handleErr} />}
      {tab === "qr" && <QrManager onError={handleErr} />}

      {WORKER_TABS.includes(tab) && (
        <>
          <input className="search" placeholder="Naam ya mobile number se khojo" value={q} onChange={(e) => setQ(e.target.value)} />
          {!list && <p className="msg">Load ho raha hai...</p>}
          {list && list.length === 0 && <p className="msg">Koi nahi mila</p>}

          {(list || []).map((w) => (
            <article className="card" key={w._id}>
              <div className="card-head">
                <h3>{w.name}</h3>
                {w.isVerified && <span className="badge">✔ Verified</span>}
              </div>
              <p className="meta"><span>📞 {w.phone}</span>{w.areaId?.name && <span>📍 {w.areaId.name}</span>}</p>
              <p className="meta"><span>{w.categories.map((c) => c.name_hi).join(", ")}</span></p>
              {w.headline && <p className="headline">{w.headline}</p>}
              {rateText(w.rate) && <p className="rate">{rateText(w.rate)}</p>}
              <p className="meta"><span>Source: {w.source}</span></p>
              {w.banReason && <p className="err">Ban wajah: {w.banReason}</p>}

              <div className="actions">
                {w.status === "pending" && (
                  <>
                    <button className="act call" onClick={() => act(w._id, "approve")}>Approve</button>
                    <button className="act no" onClick={() => act(w._id, "reject")}>Reject</button>
                  </>
                )}
                {w.status === "approved" && (
                  <>
                    <button className="act wa" onClick={() => toggleVerified(w)}>{w.isVerified ? "Verified hatao" : "Verified lagao"}</button>
                    <button className="act no" onClick={() => ban(w._id)}>Ban</button>
                  </>
                )}
                {(w.status === "banned" || w.status === "rejected") && (
                  <button className="act call" onClick={() => act(w._id, "approve")}>Approve / Unban</button>
                )}
              </div>
            </article>
          ))}
        </>
      )}
    </>
  );
}

export default function Admin() {
  const [loggedIn, setLoggedIn] = useState(!!localStorage.getItem("adminToken"));
  const logout = useCallback(() => {
    localStorage.removeItem("adminToken");
    setLoggedIn(false);
  }, []);

  return loggedIn ? <Dashboard onLogout={logout} /> : <Login onLogin={() => setLoggedIn(true)} />;
}