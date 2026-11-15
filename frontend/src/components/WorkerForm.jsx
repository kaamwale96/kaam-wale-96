import { useEffect, useState } from "react";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";
import { RATE_UNITS } from "../utils/format";
import CategoryPicker from "./CategoryPicker";
import PhotoPicker from "./PhotoPicker";
import NewCategoryInline from "./NewCategoryInline";
import NewAreaInline from "./NewAreaInline";

const empty = { name: "", phone: "", headline: "", areaId: "", experience: "", amount: "", unit: "per_day", consent: false, website: "" };

export default function WorkerForm({ onSubmit, needConsent = true, admin = false }) {
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [f, setF] = useState(empty);
  const [sel, setSel] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [unitTouched, setUnitTouched] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadCats = () => api("/categories").then(setCats).catch(() => {});
  const loadAreas = () => api(`/areas?town=${DEFAULT_TOWN}`).then(setAreas).catch(() => {});

  useEffect(() => {
    loadCats();
    loadAreas();
  }, []);

  const groups = [];
  cats.forEach((c) => {
    if (!groups.find((g) => g.slug === c.group.slug)) groups.push(c.group);
  });

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const pickCats = (slugs) => {
    setSel(slugs);
    const first = cats.find((c) => c.slug === slugs[0]);
    if (first && !unitTouched) setF((x) => ({ ...x, unit: first.defaultRateUnit }));
  };

  // naya kaam bana: list reload karo aur use apne aap chun lo
  const onCategoryCreated = async (c) => {
    await loadCats();
    setSel((s) => (s.length < 5 && !s.includes(c.slug) ? [...s, c.slug] : s));
    if (!unitTouched && sel.length === 0) setF((x) => ({ ...x, unit: c.defaultRateUnit }));
  };

  // naya elaka bana: list reload karo aur use apne aap chun lo
  const onAreaCreated = async (a) => {
    await loadAreas();
    setF((x) => ({ ...x, areaId: a._id }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!f.name.trim()) return setErr(t("errName"));
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr(t("errPhone"));
    if (sel.length === 0) return setErr(t("errCat"));
    if (needConsent && !f.consent) return setErr(t("errConsent"));

    const payload = {
      name: f.name.trim(),
      phone: f.phone,
      headline: f.headline.trim(),
      categories: sel,
      areaId: f.areaId || undefined,
      experience: f.experience ? Number(f.experience) : undefined,
      rate: f.amount ? { amount: Number(f.amount), unit: f.unit } : undefined,
      photo: photo || undefined,
      consent: needConsent ? f.consent : true,
      website: f.website,
    };

    setBusy(true);
    try {
      await onSubmit(payload);
      setF(empty);
      setSel([]);
      setPhoto(null);
      setUnitTouched(false);
    } catch (e2) {
      setErr(e2.message === "error" ? t("error") : e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label>{t("fName")}<input value={f.name} onChange={set("name")} maxLength={60} /></label>
      <label>{t("fPhone")}<input value={f.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} /></label>

      <PhotoPicker value={photo} onChange={setPhoto} admin={admin} />

      <label>{t("fHeadline")}<input value={f.headline} onChange={set("headline")} maxLength={80} /></label>

      <p className="lbl">{t("fCategory")}</p>
      <CategoryPicker categories={cats} selected={sel} onChange={pickCats} />
      {admin && <NewCategoryInline groups={groups} onCreated={onCategoryCreated} />}

      <label>{t("fArea")}
        <select value={f.areaId} onChange={set("areaId")}>
          <option value="">{t("fAreaPick")}</option>
          {areas.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
        </select>
      </label>
      {admin && <NewAreaInline onCreated={onAreaCreated} />}

      <label>{t("fExp")}<input value={f.experience} onChange={set("experience")} inputMode="numeric" maxLength={2} /></label>

      <p className="lbl">{t("fRate")}</p>
      <div className="row">
        <input placeholder="₹" value={f.amount} onChange={set("amount")} inputMode="numeric" maxLength={7} />
        <select value={f.unit} onChange={(e) => { setUnitTouched(true); set("unit")(e); }}>
          {RATE_UNITS.map((u) => <option key={u} value={u}>{t(u)}</option>)}
        </select>
      </div>

      <input className="hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} aria-hidden="true" />

      {needConsent && (
        <label className="check"><input type="checkbox" checked={f.consent} onChange={set("consent")} /> {t("fConsent")}</label>
      )}

      {err && <p className="err">{err}</p>}
      <button className="btn full" disabled={busy}>{busy ? t("sending") : t("submit")}</button>
    </form>
  );
}