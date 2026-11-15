import { useState } from "react";
import { api } from "../api";
import { t } from "../i18n";
import { useToast } from "./Toasts";

const TYPES = ["wrong_number", "extra_money", "work_not_done", "other"];

export default function ReportForm({ workerId, onDone }) {
  const toast = useToast();
  const [type, setType] = useState("wrong_number");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const send = async () => {
    setBusy(true);
    setErr("");
    try {
      await api("/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workerId, type, note }),
      });
      toast.success(t("reportThanks"));
      onDone(); // form band
    } catch (e) {
      const msg = e.message === "error" || e.name === "TypeError" ? t("error") : e.message;
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="report">
      <p className="lbl">{t("reportTitle")}</p>
      {TYPES.map((k) => (
        <label className="radio" key={k}>
          <input type="radio" name={`rp-${workerId}`} checked={type === k} onChange={() => setType(k)} />
          {t(`rp_${k}`)}
        </label>
      ))}
      <input className="search" placeholder={t("reportNote")} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      {err && <p className="err">{err}</p>}
      <button className="btn" onClick={send} disabled={busy}>{busy ? t("sending") : t("reportSend")}</button>
    </div>
  );
}