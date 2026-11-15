import { useState } from "react";
import Icon from "./Icon";

const PERIODS = [["today", "Aaj"], ["last7", "7 din"], ["last30", "30 din"]];
const KPIS = [
  ["Visits", "visits"],
  ["Alag log", "unique"],
  ["QR scans", "scans"],
  ["Calls", "calls"],
  ["WhatsApp", "whatsapp"],
];
const SEGS = [
  ["Live", "approved", "var(--brand)"],
  ["Pending", "pending", "#e0a100"],
  ["Banned", "banned", "var(--red)"],
  ["Removed", "removed", "#8a968f"],
  ["Rejected", "rejected", "#c9d1cc"],
];

export default function StatsPanel({ stats, onRefresh, onGo }) {
  const [period, setPeriod] = useState("last7");
  if (!stats) return <p className="msg">Load ho raha hai...</p>;

  const w = stats.workers;
  const total = SEGS.reduce((n, [, k]) => n + (w[k] || 0), 0);
  const tr = stats.traffic;
  const nothing = w.pending === 0 && stats.reportsOpen === 0;

  return (
    <>
      <div className="attn">
        {nothing ? (
          <div className="attn-item ok">
            <div><b>Sab clear</b><span>Koi worker approval ya shikayat baaki nahi</span></div>
            <Icon name="check" size={22} />
          </div>
        ) : (
          <>
            {w.pending > 0 && (
              <div className="attn-item warn">
                <div><b>{w.pending} worker approval ke liye</b><span>Call karke check karo, phir approve</span></div>
                <button className="rbtn primary" onClick={() => onGo("workers", "pending")}>Dekho</button>
              </div>
            )}
            {stats.reportsOpen > 0 && (
              <div className="attn-item warn">
                <div><b>{stats.reportsOpen} khuli shikayat</b><span>Customers ne galat jaankari bataai</span></div>
                <button className="rbtn primary" onClick={() => onGo("help")}>Dekho</button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Workers</h2>
          <span className="muted">{total} total · {w.verified} verified</span>
        </div>
        <div className="bar" role="img" aria-label="Workers ka status">
          {SEGS.map(([label, k, color]) =>
            w[k] > 0 ? <span key={k} style={{ width: `${(w[k] / total) * 100}%`, background: color }} title={`${label}: ${w[k]}`} /> : null
          )}
        </div>
        <ul className="legend">
          {SEGS.map(([label, k, color]) => (
            <li key={k}>
              <i style={{ background: color }} />
              <span>{label}</span>
              <b>{w[k]}</b>
            </li>
          ))}
        </ul>
      </div>

      {tr ? (
        <div className="panel">
          <div className="panel-head">
            <h2>Site ka hisaab</h2>
            <div className="tabs">
              {PERIODS.map(([k, label]) => (
                <button key={k} className={`tab ${period === k ? "on" : ""}`} onClick={() => setPeriod(k)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="kpis">
            {KPIS.map(([label, k]) => (
              <div className="kpi" key={k}>
                <b>{tr[period][k]}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="hint">
            Visit = site ek baar kholna. Alag log = alag browser. QR scan = QR ke link se aaya visit.
            Aapki apni (admin login wali) visit gini nahi jati.
          </p>

          <h3 className="sub-h">Top dukaan (30 din)</h3>
          {tr.topSources.length === 0 && <p className="muted">Abhi koi scan nahi</p>}
          {tr.topSources.map((s) => {
            const max = Math.max(...tr.topSources.map((x) => x.scans), 1);
            return (
              <div className="toprow" key={s.slug}>
                <span>{s.name}</span>
                <div className="tbar"><i style={{ width: `${(s.scans / max) * 100}%` }} /></div>
                <b>{s.scans}</b>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="hint">Visit aur scan ke numbers sirf Super Admin ko dikhte hain.</p>
      )}

      <button className="rbtn" onClick={onRefresh}>Refresh</button>
    </>
  );
}