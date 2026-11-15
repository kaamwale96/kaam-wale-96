import { useCallback, useEffect, useState } from "react";
import { adminCall } from "../utils/adminCall";
import { RATE_UNITS } from "../utils/format";
import { t } from "../i18n";

const NEW_GROUP = "__new";
const blank = {
  name_hi: "", name_en: "", slug: "", icon: "🛠️", order: "", keywords: "",
  defaultRateUnit: "per_day", groupSlug: "", gSlug: "", gHi: "", gEn: "",
};

export default function CategoryManager({ onError }) {
  const [list, setList] = useState(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const load = useCallback(() => {
    adminCall("/categories").then(setList).catch(onError);
  }, [onError]);
  useEffect(load, [load]);

  const groups = [];
  (list || []).forEach((c) => {
    if (!groups.find((g) => g.slug === c.group.slug)) groups.push(c.group);
  });

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const edit = (c) => {
    setEditId(c._id);
    setF({
      ...blank,
      name_hi: c.name_hi, name_en: c.name_en, slug: c.slug, icon: c.icon,
      order: String(c.order), keywords: (c.keywords || []).join(", "),
      defaultRateUnit: c.defaultRateUnit, groupSlug: c.group.slug,
    });
    setErr(""); setOk("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => { setEditId(null); setF(blank); setErr(""); };

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setOk("");

    const group =
      f.groupSlug === NEW_GROUP
        ? { slug: f.gSlug.trim().toLowerCase(), name_hi: f.gHi.trim(), name_en: f.gEn.trim() }
        : groups.find((g) => g.slug === f.groupSlug);

    if (!f.name_hi.trim() || !f.name_en.trim()) return setErr("Hindi aur English dono naam likho");
    if (!editId && !/^[a-z0-9-]{2,40}$/.test(f.slug)) return setErr("Code English me likho (a-z, 0-9, -)");
    if (!group || !group.slug || !group.name_hi || !group.name_en) return setErr("Group chuno ya naya group poora bharo");

    const body = {
      name_hi: f.name_hi.trim(),
      name_en: f.name_en.trim(),
      icon: f.icon || "🛠️",
      order: Number(f.order) || (list?.length || 0) + 1,
      defaultRateUnit: f.defaultRateUnit,
      keywords: f.keywords.split(",").map((k) => k.trim()).filter(Boolean),
      group,
    };

    try {
      if (editId) await adminCall(`/categories/${editId}`, "PATCH", body);
      else await adminCall("/categories", "POST", { ...body, slug: f.slug });
      setOk(editId ? "Badlav save ho gaya ✔" : "Nayi category jud gayi ✔");
      reset();
      load();
    } catch (e2) {
      if (e2.status === 401 || e2.status === 403) onError(e2);
      else setErr(e2.message);
    }
  };

  const toggle = async (c) => {
    try { await adminCall(`/categories/${c._id}`, "PATCH", { isActive: !c.isActive }); load(); } catch (e) { onError(e); }
  };

  return (
    <>
      <form className="form box" onSubmit={submit}>
        <h2 className="sub">{editId ? "Category badlo" : "Nayi category jodo"}</h2>

        <label>Hindi naam<input value={f.name_hi} onChange={set("name_hi")} placeholder="जैसे: दर्ज़ी" /></label>
        <label>English naam<input value={f.name_en} onChange={set("name_en")} placeholder="Tailor" /></label>

        {!editId && (
          <label>Code (English, chhote akshar)
            <input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} placeholder="tailor" />
          </label>
        )}

        <label>Search ke shabd (Hinglish, comma se alag)
          <input value={f.keywords} onChange={set("keywords")} placeholder="darzi, silai, kapde" />
        </label>

        <div className="row">
          <label>Icon (emoji)<input value={f.icon} onChange={set("icon")} maxLength={4} /></label>
          <label>Kram (order)<input value={f.order} onChange={set("order")} inputMode="numeric" maxLength={3} /></label>
        </div>

        <label>Rate kis hisaab se
          <select value={f.defaultRateUnit} onChange={set("defaultRateUnit")}>
            {RATE_UNITS.map((u) => <option key={u} value={u}>{t(u)}</option>)}
          </select>
        </label>

        <label>Group
          <select value={f.groupSlug} onChange={set("groupSlug")}>
            <option value="">-- chuno --</option>
            {groups.map((g) => <option key={g.slug} value={g.slug}>{g.name_hi}</option>)}
            <option value={NEW_GROUP}>+ Naya group</option>
          </select>
        </label>

        {f.groupSlug === NEW_GROUP && (
          <>
            <label>Group ka code (English)<input value={f.gSlug} onChange={set("gSlug")} placeholder="khet-kheti" /></label>
            <label>Group ka Hindi naam<input value={f.gHi} onChange={set("gHi")} /></label>
            <label>Group ka English naam<input value={f.gEn} onChange={set("gEn")} /></label>
          </>
        )}

        {err && <p className="err">{err}</p>}
        {ok && <p className="ok">{ok}</p>}
        <div className="row">
          <button className="btn full">{editId ? "Save karo" : "Jodo"}</button>
          {editId && <button type="button" className="btn full ghost" onClick={reset}>Raddh</button>}
        </div>
        <p className="hint">Category delete nahi hoti, sirf hide hoti hai, kyunki log uske saath jude hote hain. Code baad me badla nahi ja sakta.</p>
      </form>

      {!list && <p className="msg">Load ho raha hai...</p>}

      {groups.map((g) => (
        <section key={g.slug}>
          <h2 className="group">{g.name_hi}</h2>
          {list.filter((c) => c.group.slug === g.slug).map((c) => (
            <div key={c._id} className={`crow ${c.isActive ? "" : "off"}`}>
              <div>
                <strong>{c.icon} {c.name_hi}</strong> <span className="dim">({c.name_en})</span>
                <div className="dim">{c.slug} · {t(c.defaultRateUnit)} {!c.isActive && "· HIDDEN"}</div>
              </div>
              <div className="cbtns">
                <button className="mini" onClick={() => edit(c)}>Badlo</button>
                <button className="mini" onClick={() => toggle(c)}>{c.isActive ? "Hide" : "Show"}</button>
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}