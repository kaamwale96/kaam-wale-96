import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { t } from "../i18n";
import WorkerForm from "../components/WorkerForm";

export default function Join() {
  const [done, setDone] = useState(false);

  const submit = (body) =>
    api("/workers/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(() => { setDone(true); window.scrollTo(0, 0); });

  if (done) {
    return (
      <div className="thanks">
        <h1 className="title">✅ {t("thanksTitle")}</h1>
        <p>{t("thanksText")}</p>
        <Link to="/" className="btn" style={{ display: "inline-block", textDecoration: "none" }}>{t("goHome")}</Link>
      </div>
    );
  }

  return (
    <>
      <Link to="/" className="back">{t("back")}</Link>
      <h1 className="title">{t("joinTitle")}</h1>
      <p className="note" style={{ textAlign: "left", margin: "0 0 6px" }}>{t("joinIntro")}</p>
      <WorkerForm onSubmit={submit} showConsent />
    </>
  );
}