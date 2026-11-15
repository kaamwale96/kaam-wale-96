import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { t } from "../i18n";
import { useToast } from "../components/Toasts";
import WorkerForm from "../components/WorkerForm";

export default function Join() {
  const toast = useToast();
  const [done, setDone] = useState(false);

  const send = async (payload) => {
    try {
      await api("/workers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setDone(true);
      window.scrollTo(0, 0);
      toast.success(t("thanks"), { ms: 7000 });
    } catch (e) {
      toast.error(e.message === "error" || e.name === "TypeError" ? t("error") : e.message);
      throw e; // form apne andar bhi galti dikhayega
    }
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