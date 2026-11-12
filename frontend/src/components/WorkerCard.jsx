import { t } from "../i18n";
import { rateText, telLink, waLink } from "../utils/format";

export default function WorkerCard({ w }) {
  const rate = rateText(w.rate);

  return (
    <article className="card">
      <div className="card-head">
        <h3>{w.name}</h3>
        {w.isVerified && <span className="badge">{t("verified")}</span>}
      </div>

      {w.headline && <p className="headline">{w.headline}</p>}

      <p className="meta">
        {w.areaId?.name && <span>📍 {w.areaId.name}</span>}
        {w.experience > 0 && <span>🛠️ {w.experience} {t("years")}</span>}
      </p>

      {rate && <p className="rate">{rate}</p>}

      <div className="actions">
        <a className="act call" href={telLink(w.phone)}>{t("call")}</a>
        <a
          className="act wa"
          href={waLink(w.phone, t("waMessage"))}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("whatsapp")}
        </a>
      </div>
    </article>
  );
}