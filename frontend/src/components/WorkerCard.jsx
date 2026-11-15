import { useState } from "react";
import { Link } from "react-router-dom";
import { t } from "../i18n";
import { rateText, telLink, waLink } from "../utils/format";
import { trackEvent } from "../utils/track";
import Avatar from "./Avatar";
import ReportForm from "./ReportForm";

export default function WorkerCard({ w, big = false }) {
  const [reporting, setReporting] = useState(false);
  const rate = rateText(w.rate);
  const cats = (w.categories || []).map((c) => c.name_hi).join(", ");

  const share = async () => {
    trackEvent("share", w._id);
    const url = `${window.location.origin}/worker/${w._id}`;
    const text = `${t("shareText")} ${w.name}${cats ? ` (${cats})` : ""}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: w.name, text, url });
        return;
      } catch {
        return; // user ne cancel kiya
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <article className="wcard">
      <div className="wcard-top">
        <Avatar worker={w} size={big ? 400 : 200} className={big ? "big" : ""} />
        <div className="wcard-info">
          <div className="wname-row">
            <h3><Link to={`/worker/${w._id}`}>{w.name}</Link></h3>
            {w.isVerified && <span className="vbadge">{t("verified")}</span>}
          </div>
          {w.headline && <p className="wline">{w.headline}</p>}
          {(w.categories || []).length > 0 && (
            <div className="wchips">
              {w.categories.map((c) => (
                <span className="wchip" key={c.slug}>{c.icon} {c.name_hi}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {(w.areaId?.name || w.experience > 0) && (
        <div className="wmeta">
          {w.areaId?.name && <span>📍 {w.areaId.name}</span>}
          {w.experience > 0 && <span>🛠️ {w.experience} {t("years")}</span>}
        </div>
      )}

      {rate && <p className="wrate">{rate}</p>}

      <div className="wacts">
        <a className="wbtn call" href={telLink(w.phone)} onClick={() => trackEvent("call", w._id)}>
          {t("call")}
        </a>
        <a
          className="wbtn wa"
          href={waLink(w.phone, t("waMessage"))}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent("whatsapp", w._id)}
        >
          {t("whatsapp")}
        </a>
      </div>

      <div className="wfoot">
        <button className="link2" onClick={share}>{t("share")}</button>
        <button className="link2" onClick={() => setReporting((x) => !x)}>{t("report")}</button>
      </div>
      {reporting && <ReportForm workerId={w._id} onDone={() => setReporting(false)} />}
    </article>
  );
}