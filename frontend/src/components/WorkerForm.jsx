import { useEffect, useState } from "react";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";

const UNITS = ["per_day", "per_hour", "per_month", "per_visit", "per_job"];
const EMPTY = {
  name: "", phone: "", headline: "", areaId: "",
  experience: "", amount: "", unit: "per_day", consent: false, website: "",
};

export default function WorkerForm({ onSubmit, showConsent = false }) {
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [picked, setPicked] = useState([]);
  const [unitTouched, setUnitTouched] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api("/categories"), api(`/areas?town=${DEFAULT_TOWN}`)])
      .then(([c, a]) => { setCats(c); setAreas(a); })
      .catch(() => setErr(t("error")));
  }, []);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const toggle = (slug) => {
    let next;
    if (picked.includes(slug)) next = picked.filter((s) => s !== slug);
    else {
      if (picked.length >= 5) return;
      next = [...picked, slug];
    }
    setPicked(next);
    // pehle chune kaam ka default rate unit (jaise tuition = per month)
    if (!unitTouched && next.length) {
      const first = cats.find((c) => c.slug === next[0]);
      if (first) setF((p) => ({ ...p, unit: first.defaultRateUnit }));
    }
  };

  const groups = [];
  cats.forEach((c) => {
    let g = groups.find((x) => x.slug === c.group.slug);
    if (!g) groups.push((g = { slug: c.group.slug, name: c.group.name_hi, items: [] }));
    g.items.push(c);
  });

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!f.name.trim()) return setErr(t("errName"));
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setErr(t("errPhone"));
    if (picked.length === 0) return setErr(t("errWork"));
    if (showConsent && !f.consent) return setErr(t("errConsent"));

    const body = { name: f.name.trim(), phone: f.phone, categories: picked, website: f.website };
    if (f.headline.trim()) body.headline = f.headline.trim();
    if (f.areaId) body.areaId = f.areaId;
    if (f.experience) body.experience = Number(f.experience);
    if (f.amount) body.rate = { amount: Number(f.amount), unit: f.unit };
    if (showConsent) body.consent = true;

    setBusy(true);
    try {
      await onSubmit(body);
      setF(EMPTY);
      setPicked([]);
      setUnitTouched(false);
    } catch (ex) {
      setErr(
        ex.message === "Failed to fetch" ? t("errNet")
        : ex.message === "error" ? t("error")
        : ex.message
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div>
        <label className="lbl">{t("fName")}</label>
        <input className="input" value={f.name} onChange={set("name")} maxLength={60} autoComplete="name" />
      </div>

      <div>
        <label className="lbl">{t("fPhone")}</label>
        <input
          className="input" inputMode="numeric" maxLength={10} value={f.phone}
          onChange={(e) => setF((p) => ({ ...p, phone: e.target.value.replace(/\D/g, "") }))}
        />
      </div>

      <div>
        <label className="lbl">{t("fWork")}</label>
        {groups.map((g) => (
          <div key={g.slug}>
            <p className="glabel">{g.name}</p>
            <div className="chips">
              {g.items.map((c) => (
                <button
                  type="button" key={c.slug}
                  className={`chip ${picked.includes(c.slug) ? "on" : ""}`}
                  onClick={() => toggle(c.slug)}
                >
                  {c.icon} {c.name_hi}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div>
        <label className="lbl">{t("fHeadline")}</label>
        <input className="input" value={f.headline} onChange={set("headline")} maxLength={80} placeholder={t("fHeadlineHint")} />
      </div>

      <div>
        <label className="lbl">{t("fArea")}</label>
        <select className="input" value={f.areaId} onChange={set("areaId")}>
          <option value="">{t("fAreaAny")}</option>
          {areas.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
        </select>
      </div>

      <div className="row2">
        <div>
          <label className="lbl">{t("fExp")}</label>
          <input className="input" type="number" inputMode="numeric" min="0" max="60" value={f.experience} onChange={set("experience")} />
        </div>
        <div>
          <label className="lbl">{t("fRate")}</label>
          <input className="input" type="number" inputMode="numeric" min="0" max="1000000" placeholder="₹" value={f.amount} onChange={set("amount")} />
        </div>
      </div>

      <div>
        <select
          className="input" value={f.unit}
          onChange={(e) => { setUnitTouched(true); setF((p) => ({ ...p, unit: e.target.value })); }}
        >
          {UNITS.map((u) => <option key={u} value={u}>{t(u)}</option>)}
        </select>
      </div>

      {/* honeypot: insaan ko dikhta nahi, bots bhar dete hain */}
      <div className="hp" aria-hidden="true">
        <input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} />
      </div>

      {showConsent && (
        <label className="check">
          <input type="checkbox" checked={f.consent} onChange={(e) => setF((p) => ({ ...p, consent: e.target.checked }))} />
          <span>{t("fConsent")}</span>
        </label>
      )}

      {err && <p className="err">{err}</p>}

      <button className="btn" disabled={busy}>{busy ? t("fSending") : t("fSubmit")}</button>
    </form>
  );
}