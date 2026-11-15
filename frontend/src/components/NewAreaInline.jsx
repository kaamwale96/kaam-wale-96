import { useState } from "react";
import { adminCall } from "../utils/adminCall";

export default function NewAreaInline({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setErr("");
    if (name.trim().length < 2) return setErr("Elake ka naam likho");
    setBusy(true);
    try {
      const area = await adminCall("/areas", "POST", { name: name.trim() });
      setName("");
      setOpen(false);
      await onCreated(area);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return <button type="button" className="link2" onClick={() => setOpen(true)}>+ नया इलाका जोड़ें (list me nahi hai?)</button>;
  }

  return (
    <div className="newcat">
      <label>Naye elake / mohalle ka naam
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="जैसे: Sitapur Road" autoFocus />
      </label>
      {err && <p className="err">{err}</p>}
      <div className="row">
        <button type="button" className="btn full" onClick={save} disabled={busy}>{busy ? "Ban raha hai..." : "Jodo"}</button>
        <button type="button" className="btn full ghost" onClick={() => setOpen(false)}>Raddh</button>
      </div>
    </div>
  );
}