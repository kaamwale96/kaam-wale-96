import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { t } from "../i18n";
import WorkerForm from "../components/WorkerForm";

export default function Join() {
  const [done, setDone] = useState(false);

  const send = async (payload) => {
    await api("/workers/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setDone(true);
  };

  return (
    <>
      <Link to="/" className="back">{t("back")}</Link>
      <h1 className="title">{t("joinTitle")}</h1>
      {done ? (
        <p className="thanks">{t("thanks")}</p>
      ) : (
        <>
          <p className="note left">{t("joinSub")}</p>
          <WorkerForm onSubmit={send} needConsent />
        </>
      )}
    </>
  );
}