import { Link, useSearchParams } from "react-router-dom";
import { t } from "../i18n";
import { telLink, waLink } from "../utils/format";

const ADMIN = (import.meta.env.VITE_ADMIN_WHATSAPP || "").replace(/\D/g, "").slice(-10);

export default function Help() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const name = params.get("name");

  const msg =
    id && name
      ? t("helpMsgId").replace("{name}", name.slice(0, 60)).replace("{id}", id.slice(0, 30))
      : t("helpMsg");

  return (
    <>
      <Link to="/" className="back">{t("back")}</Link>
      <h1 className="title">{t("helpTitle")}</h1>
      <p className="safety">{t("helpIntro")}</p>

      {ADMIN ? (
        <div className="actions">
          <a className="act wa" href={waLink(ADMIN, msg)} target="_blank" rel="noopener noreferrer">{t("helpWa")}</a>
          <a className="act call" href={telLink(ADMIN)}>{t("helpCall")}</a>
        </div>
      ) : (
        <p className="msg">{t("helpNoContact")}</p>
      )}
    </>
  );
}