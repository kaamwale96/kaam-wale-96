import { useCallback, useEffect, useState } from "react";
import { adminCall } from "../../utils/adminCall";
import { telLink, waLink } from "../../utils/format";

const LABEL = {
  wrong_number: "Number galat / band",
  extra_money: "Zyada paise maange",
  work_not_done: "Kaam adhura chhoda",
  other: "Kuch aur",
};

export default function HelpInbox({ onError, onChange }) {
  const [status, setStatus] = useState("open");
  const [list, setList] = useState(null);

  const load = useCallback(() => {
    setList(null);
    adminCall(`/reports?status=${status}`).then(setList).catch(onError);
  }, [status, onError]);

  useEffect(load, [load]);

  const done = () => { load(); onChange(); };

  const close = async (r) => {
    try { await adminCall(`/reports/${r._id}/close`, "POST"); done(); } catch (e) { onError(e); }
  };

  const ban = async (r) => {
    const reason = window.prompt("Ban ki wajah likho:", LABEL[r.type]);
    if (!reason || !reason.trim()) return;
    try {
      await adminCall(`/workers/${r.workerId._id}/ban`, "POST", { reason });
      await adminCall(`/reports/${r._id}/close`, "POST");
      done();
    } catch (e) { onError(e); }
  };

  return (
    <>
      <div className="tabs">
        <button className={`tab ${status === "open" ? "on" : ""}`} onClick={() => setStatus("open")}>Khuli</button>
        <button className={`tab ${status === "closed" ? "on" : ""}`} onClick={() => setStatus("closed")}>Band</button>
      </div>

      {!list && <p className="msg">Load ho raha hai...</p>}
      {list && list.length === 0 && <p className="msg">Koi shikayat nahi</p>}

      {(list || []).map((r) => (
        <article className="card" key={r._id}>
          <div className="card-head">
            <h3>{r.workerId?.name || "(worker nahi mila)"}</h3>
            <span className="pill pending">{LABEL[r.type]}</span>
          </div>
          {r.workerId && (
            <p className="meta">
              <span>📞 {r.workerId.phone}</span>
              <span>Status: {r.workerId.status}</span>
            </p>
          )}
          {r.note && <p className="headline">"{r.note}"</p>}
          <p className="dim">{new Date(r.createdAt).toLocaleString("en-IN")}</p>

          {r.workerId && status === "open" && (
            <>
              <div className="actions">
                <a className="act call" href={telLink(r.workerId.phone)}>📞 Call</a>
                <a className="act wa" href={waLink(r.workerId.phone, "नमस्ते, Kaam Wale 96 से बोल रहे हैं।")} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
              </div>
              <div className="actions">
                <button className="act no" onClick={() => ban(r)}>Ban karo</button>
                <button className="act wa" onClick={() => close(r)}>Theek hai, band karo</button>
              </div>
            </>
          )}
        </article>
      ))}
    </>
  );
}