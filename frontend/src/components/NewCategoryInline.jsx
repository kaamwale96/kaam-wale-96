import { useState } from "react";
import { adminCall, adminRole } from "../utils/adminCall";
import { RATE_UNITS } from "../utils/format";
import { t } from "../i18n";

const makeSlug = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const NEW_GROUP = "__new";
const blank = { name_hi: "", name_en: "", icon: "🛠️", unit: "per_day", groupSlug: "", gHi: "", gEn: "", keywords: "" };

export default function NewCategoryInline({ groups, onCreated }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (adminRole() !== "superAdmin") {
    return <p className="hint">Naya kaam sirf Super Admin jod sakta hai.</p>;
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    setErr("");
    const slug = makeSlug(f.name_en);
    if (!f.name_hi.trim() || !f.name_en.trim()) return setErr("Hindi aur English dono naam likho");
    if (slug.length < 2) return setErr("English naam English akshar me likho (code usi se banta hai)");

    let group;
    if (f.groupSlug === NEW_GROUP) {
      group = { slug: makeSlug(f.gEn).slice(0, 30), name_hi: f.gHi.trim(), name_en: f.gEn.trim() };
      if (group.slug.length < 2 || !group.name_hi) return setErr("Naye group ka Hindi aur English naam likho");
    } else {
      group = groups.find((g) => g.slug === f.groupSlug);
      if (!group) return setErr("Group chuno");
    }

    setBusy(true);
    try {
      const created = await adminCall("/categories", "POST", {
        name_hi: f.name_hi.trim(),
        name_en: f.name_en.trim(),
        slug,
        icon: f.icon || "🛠️",
        order: 900,
        defaultRateUnit: f.unit,
        keywords: f.keywords.split(",").map((k) => k.trim()).filter(Boolean),
        group,
      });
      setF(blank);
      setOpen(false);
      await onCreated(created);
    } catch (e) {
      setErr(e.status === 409 ? "Ye code pehle se hai. English naam thoda badal ke dekho." : e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return <button type="button" className="link2" onClick={() => setOpen(true)}>+ नया काम जोड़ें (list me nahi hai?)</button>;
  }

  return (
    <div className="newcat">
      <p className="lbl">Naya kaam</p>
      <label>Hindi naam<input value={f.name_hi} onChange={set("name_hi")} placeholder="जैसे: दर्ज़ी" /></label>
      <label>English naam<input value={f.name_en} onChange={set("name_en")} placeholder="Tailor" /></label>
      <div className="row">
        <label>Icon (emoji)<input value={f.icon} onChange={set("icon")} maxLength={4} /></label>
        <label>Rate kaise
          <select value={f.unit} onChange={set("unit")}>
            {RATE_UNITS.map((u) => <option key={u} value={u}>{t(u)}</option>)}
          </select>
        </label>
      </div>
      <label>Group
        <select value={f.groupSlug} onChange={set("groupSlug")}>
          <option value="">-- chuno --</option>
          {groups.map((g) => <option key={g.slug} value={g.slug}>{g.name_hi}</option>)}
          <option value={NEW_GROUP}>+ Naya group</option>
        </select>
      </label>
      {f.groupSlug === NEW_GROUP && (
        <>
          <label>Group ka Hindi naam<input value={f.gHi} onChange={set("gHi")} /></label>
          <label>Group ka English naam<input value={f.gEn} onChange={set("gEn")} /></label>
        </>
      )}
      <label>Search ke shabd (Hinglish, comma se alag, chahiye to)
        <input value={f.keywords} onChange={set("keywords")} placeholder="darzi, silai" />
      </label>
      {err && <p className="err">{err}</p>}
      <div className="row">
        <button type="button" className="btn full" onClick={save} disabled={busy}>{busy ? "Ban raha hai..." : "Kaam jodo"}</button>
        <button type="button" className="btn full ghost" onClick={() => setOpen(false)}>Raddh</button>
      </div>
    </div>
  );
}