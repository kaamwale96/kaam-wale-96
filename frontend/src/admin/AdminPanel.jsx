import { useEffect, useState } from "react";
import { adminApi, getName } from "./adminApi";
import WorkerForm from "../components/WorkerForm";
import { rateText, telLink } from "../utils/format";

const TABS = [
  ["pending", "नए (Pending)"],
  ["approved", "Live"],
  ["banned", "Banned"],
  ["rejected", "Rejected"],
];

export default function AdminPanel({ onLogout }) {
  const [tab, setTab] = useState("pending");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const load = () => {
    setList(null);
    adminApi(`/workers?status=${tab}&q=${encodeURIComponent(appliedQ)}`)
      .then(setList)
      .catch((e) => { setMsg(e.message); setList([]); });
  };

  useEffect(() => { load(); }, [tab, appliedQ]);

  const act = async (w, action) => {
    setMsg("");
    try {
      if (action === "ban") {
        const reason = window.prompt("Ban ki wajah likho (zaroori):");
        if (!reason || !reason.trim()) return;
        await adminApi(`/workers/${w._id}/ban`, { method: "POST", body: JSON.stringify({ reason }) });
      } else if (action === "verify") {
        await adminApi(`/workers/${w._id}`, { method: "PATCH", body: JSON.stringify({ isVerified: !w.isVerified }) });
      } else {
        if (action === "reject" && !window.confirm(`${w.name} ko reject karein?`)) return;
        await adminApi(`/workers/${w._id}/${action}`, { method: "POST" });
      }
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  const addWorker = (body) =>
    adminApi("/workers", { method: "POST", body: JSON.stringify(body) }).then(() => {
      setMsg("✅ Worker jud gaya aur live ho gaya");
      setTab("approved");
      load();
    });

  return (
    <>
      <div className="admin-bar">
        <strong>Admin: {getName()}</strong>
        <button className="sbtn alt" onClick={onLogout}>Logout</button>
      </div>

      <button className="btn" onClick={() => setShowAdd(!showAdd)}>
        {showAdd ? "बंद करें" : "+ नया worker जोड़ें"}
      </button>
      {showAdd && <WorkerForm onSubmit={addWorker} />}

      {msg && <p className="err">{msg}</p>}

      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={`tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      <form className="search" onSubmit={(e) => { e.preventDefault(); setAppliedQ(q.trim()); }}>
        <input className="input" placeholder="नाम या पूरा नंबर" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn small">खोजें</button>
      </form>

      {!list && <p className="msg">Loading...</p>}
      {list && list.length === 0 && <p className="msg">Koi nahi mila</p>}

      {list && list.map((w) => (
        <div className="card" key={w._id}>
          <div className="card-head">
            <h3>{w.name}</h3>
            {w.isVerified && <span className="badge">✔ Verified</span>}
          </div>
          <p className="meta">
            <span>📞 {w.phone}</span>
            {w.areaId?.name && <span>📍 {w.areaId.name}</span>}
            {w.experience > 0 && <span>🛠️ {w.experience} saal</span>}
          </p>
          <p className="meta"><span>{w.categories.map((c) => c.name_hi).join(", ")}</span></p>
          {w.headline && <p className="headline">{w.headline}</p>}
          {w.rate?.amount > 0 && <p className="rate">{rateText(w.rate)}</p>}
          <p className="small">
            {w.source === "self-registered" ? "Khud juda" : "Admin ne joda"} · {new Date(w.createdAt).toLocaleDateString("en-IN")}
          </p>
          {w.status === "banned" && <p className="err">Ban wajah: {w.banReason}</p>}

          <div className="row-actions">
            <a className="sbtn alt" href={telLink(w.phone)}>📞 Call</a>
            {w.status === "pending" && (<>
              <button className="sbtn ok" onClick={() => act(w, "approve")}>✔ Approve</button>
              <button className="sbtn no" onClick={() => act(w, "reject")}>Reject</button>
            </>)}
            {w.status === "approved" && (<>
              <button className="sbtn alt" onClick={() => act(w, "verify")}>
                {w.isVerified ? "Verified हटाएँ" : "Verified करें"}
              </button>
              <button className="sbtn ban" onClick={() => act(w, "ban")}>Ban</button>
            </>)}
            {(w.status === "banned" || w.status === "rejected") && (
              <button className="sbtn ok" onClick={() => act(w, "approve")}>
                {w.status === "banned" ? "Unban (Approve)" : "Approve"}
              </button>
            )}
          </div>
        </div>
      ))}

      <p className="small" style={{ marginTop: 14 }}>Ek baar me 100 tak dikhte hain. Zyada ho to naam ya number se khojein.</p>
    </>
  );
}