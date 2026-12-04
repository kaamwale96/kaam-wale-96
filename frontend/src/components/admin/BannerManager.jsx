import { useCallback, useEffect, useState } from "react";
import { adminCall } from "../../utils/adminCall";
import PhotoPicker from "../PhotoPicker";

const PLACE = {
  top: "Sabse upar (header ke neeche)",
  home: "Home par categories ke beech",
  list: "Worker list ke beech",
};
const blank = { type: "message", title: "", text: "", linkUrl: "", placement: "top", start: "", end: "", image: null };

const toDateInput = (d) => {
  if (!d) return "";
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

export default function BannerManager({ onError }) {
  const [list, setList] = useState(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const load = useCallback(() => {
    adminCall("/banners").then(setList).catch(onError);
  }, [onError]);
  useEffect(load, [load]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const reset = () => { setF(blank); setEditId(null); };

  const edit = (b) => {
    setEditId(b._id);
    setF({
      type: b.type, title: b.title || "", text: b.text || "", linkUrl: b.linkUrl || "",
      placement: b.placement, start: toDateInput(b.startsAt), end: toDateInput(b.endsAt), image: b.image || null,
    });
    setErr(""); setOk("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setOk("");
    if (f.type === "message" && !f.text.trim()) return setErr("Message likhna zaroori hai");
    if (f.type === "ad" && !f.image && !f.text.trim()) return setErr("Ad me photo ya text chahiye");

    const body = {
      type: f.type, title: f.title, text: f.text, linkUrl: f.linkUrl, placement: f.placement,
      startsAt: f.start ? `${f.start}T00:00:00` : null,
      endsAt: f.end ? `${f.end}T23:59:59` : null,
      image: f.image,
    };

    try {
      if (editId) await adminCall(`/banners/${editId}`, "PATCH", body);
      else await adminCall("/banners", "POST", body);
      setOk(editId ? "Badlav save ho gaya ✔" : "Banner chalu ho gaya ✔ (site par 1 minute me dikhega)");
      reset();
      load();
    } catch (e2) {
      if (e2.status === 401 || e2.status === 403) onError(e2);
      else setErr(e2.message);
    }
  };

  const toggle = async (b) => {
    try { await adminCall(`/banners/${b._id}`, "PATCH", { isActive: !b.isActive }); load(); } catch (e) { onError(e); }
  };

  const del = async (b) => {
    if (!window.confirm("Ye banner hamesha ke liye hata dein?")) return;
    try { await adminCall(`/banners/${b._id}`, "DELETE"); load(); } catch (e) { onError(e); }
  };

  return (
    <>
      <form className="form box" onSubmit={submit}>
        <h2 className="sub">{editId ? "Banner badlo" : "Naya message / ad"}</h2>

        <label>Kya lagana hai
          <select value={f.type} onChange={set("type")}>
            <option value="message">Message (suchna, shubhkamna)</option>
            <option value="ad">Ad (vigyapan)</option>
          </select>
        </label>

        <label>Heading (chhoti)<input value={f.title} onChange={set("title")} maxLength={60} /></label>
        <label>Text<input value={f.text} onChange={set("text")} maxLength={300} /></label>

        {f.type === "ad" && (
          <>
            <p className="lbl">Ad ki photo (chahiye ho to)</p>

            <PhotoPicker admin camera={false} folder="banners" maxSide={1200} hint="विज्ञापन की फोटो: चौड़ी (लगभग 3:1, जैसे 1200×400), साफ़ लिखावट वाली। JPG, PNG या WEBP।" value={f.image} onChange={(p) => setF({ ...f, image: p })} />

          </>
        )}

        <label>Link (chahiye ho to, https:// ya tel:+91...)
          <input value={f.linkUrl} onChange={set("linkUrl")} placeholder="https://..." />
        </label>

        <label>Kahan dikhana hai
          <select value={f.placement} onChange={set("placement")}>
            {Object.entries(PLACE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        <div className="row">
          <label>Kab se<input type="date" value={f.start} onChange={set("start")} /></label>
          <label>Kab tak<input type="date" value={f.end} onChange={set("end")} /></label>
        </div>

        {err && <p className="err">{err}</p>}
        {ok && <p className="ok">{ok}</p>}
        <div className="row">
          <button className="btn full">{editId ? "Save karo" : "Chalu karo"}</button>
          {editId && <button type="button" className="btn full ghost" onClick={reset}>Raddh</button>}
        </div>
        <p className="hint">
          Ad par "विज्ञापन" ka tag apne aap lagta hai. Ek jagah par ek hi banner dikhta hai (jo pehle aaya). Tareekh khali chhodo to hamesha chalega.
        </p>
      </form>
      <p className="hint">Aap admin login me ho to aapke apne views aur click gine nahi jate. Test ke liye site ko incognito me kholo.</p>
      <button className="mini" onClick={load}>Numbers refresh karo</button>

      {!list && <p className="msg">Load ho raha hai...</p>}
      {list && list.length === 0 && <p className="msg">Abhi koi banner nahi</p>}

      {(list || []).map((b) => (
        <div key={b._id} className={`crow ${b.isActive ? "" : "off"}`}>
          <div>
            <strong>{b.type === "ad" ? "AD" : "MSG"}: {b.title || b.text?.slice(0, 30)}</strong>
            <div className="dim">
              {PLACE[b.placement]} {b.isActive ? "" : "· BAND"}
              {b.endsAt && ` · ${toDateInput(b.endsAt)} tak`}

            </div>
            <div className="ad-stats">
              <span><b>{b.views || 0}</b> baar dikha</span>
              {b.linkUrl && (
                <>
                  <span><b>{b.clicks || 0}</b> click</span>
                  <span><b>{b.uniqueClicks || 0}</b> alag log</span>
                  {b.views > 0 && <span>{((b.clicks / b.views) * 100).toFixed(1)}% click rate</span>}
                </>
              )}
            </div>
          </div>
          <div className="cbtns">
            <button className="mini" onClick={() => edit(b)}>Badlo</button>
            <button className="mini" onClick={() => toggle(b)}>{b.isActive ? "Band" : "Chalu"}</button>
            <button className="mini" onClick={() => del(b)}>Hatao</button>
          </div>
        </div>
      ))}
    </>
  );
}