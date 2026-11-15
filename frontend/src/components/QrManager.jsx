import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../api";
import { adminCall } from "../utils/adminCall";
import CategoryPicker from "./CategoryPicker";

const SITE = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
const CONTACT = import.meta.env.VITE_CONTACT || "";

const makeSlug = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

const srcUrl = (slug) => `${SITE}/?src=${slug}`;
const qrOptions = { margin: 1, errorCorrectionLevel: "H" };

// Dukaan ka type chunte hi uske hisaab se categories apne aap chun jati hain (aap badal sakte ho)
const SHOP_TYPES = [
  { key: "hardware", label: "Hardware / Cement", cats: ["rajmistri", "mazdoor", "helper", "electrician", "plumber"] },
  { key: "sanitary", label: "Sanitary / Pipe", cats: ["plumber"] },
  { key: "electrical", label: "Electrical dukaan", cats: ["electrician"] },
  { key: "tiles", label: "Tiles / Marble", cats: ["tile-fitter", "rajmistri"] },
  { key: "paint", label: "Paint dukaan", cats: ["painter"] },
  { key: "furniture", label: "Furniture / Plywood", cats: ["carpenter"] },
  { key: "bike", label: "Bike / Auto parts", cats: ["bike-mechanic"] },
  { key: "books", label: "Book / Stationery", cats: ["tuition-school", "tuition-coaching"] },
  { key: "general", label: "General / Kirana", cats: [] },
];

const lineFor = (slugs, cats) => {
  const names = slugs.map((s) => cats.find((c) => c.slug === s)?.name_hi).filter(Boolean);
  if (!names.length) return "";
  return `${names.slice(0, 3).join(", ")}${names.length > 3 ? " आदि" : ""} चाहिए?`;
};

function drawLine(ctx, text, y, size, color, weight = "700") {
  const font = (n) => `${weight} ${n}px "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`;
  let s = size;
  ctx.font = font(s);
  while (ctx.measureText(text).width > 1040 && s > 20) { s -= 2; ctx.font = font(s); }
  ctx.fillStyle = color;
  ctx.fillText(text, 620, y);
}

// A5/A4 par print hone layak poster (1240 x 1754). Badi line = jo aap likhoge ya category se bani
async function makePoster(name, slug, line) {
  const qrUrl = await QRCode.toDataURL(srcUrl(slug), { ...qrOptions, width: 760 });
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = qrUrl;
  });

  const c = document.createElement("canvas");
  c.width = 1240; c.height = 1754;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 1240, 1754);
  ctx.strokeStyle = "#0b6b3a"; ctx.lineWidth = 16; ctx.strokeRect(30, 30, 1180, 1694);
  ctx.textAlign = "center";

  drawLine(ctx, line, 250, 130, "#0b6b3a", "800");
  drawLine(ctx, "स्कैन करें और सीधे कॉल करें", 380, 66, "#1c1c1c");

  ctx.drawImage(img, 240, 470, 760, 760);

  drawLine(ctx, `${name} की सेवा में`, 1390, 72, "#0b6b3a", "800");
  drawLine(ctx, SITE.replace(/^https?:\/\//, ""), 1490, 56, "#1c1c1c");
  drawLine(ctx, "बिल्कुल फ्री • बीच में कोई ठेकेदार नहीं", 1590, 44, "#666", "600");
  if (CONTACT) drawLine(ctx, CONTACT, 1670, 40, "#666", "600");

  return c.toDataURL("image/png");
}

const download = (href, filename) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
};

export default function QrManager({ onError }) {
  const [cats, setCats] = useState([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [typeKey, setTypeKey] = useState("");
  const [customType, setCustomType] = useState("");
  const [sel, setSel] = useState([]);
  const [line, setLine] = useState("");
  const [lineTouched, setLineTouched] = useState(false);
  const [editing, setEditing] = useState(false);
  const [list, setList] = useState(null);
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminCall("/sources").then(setList).catch(onError);
  }, [onError]);

  useEffect(() => {
    api("/categories").then(setCats).catch(() => {});
    load();
  }, [load]);

  const applyCats = (slugs) => {
    setSel(slugs);
    if (!lineTouched) setLine(lineFor(slugs, cats));
  };

  const pickType = (key) => {
    setTypeKey(key);
    const t = SHOP_TYPES.find((x) => x.key === key);
    if (t) applyCats(t.cats.filter((s) => cats.some((c) => c.slug === s)));
  };

  const shopTypeText = () =>
    typeKey === "custom" ? customType.trim() : SHOP_TYPES.find((x) => x.key === typeKey)?.label || "";

  const reset = () => {
    setName(""); setSlug(""); setTypeKey(""); setCustomType(""); setSel([]);
    setLine(""); setLineTouched(false); setEditing(false); setErr("");
  };

  const show = async (n, s, l) => {
    const poster = await makePoster(n, s, l);
    setPreview({ name: n, slug: s, poster });
  };

  const create = async (e) => {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("Dukaan ya area ka naam likho");
    if (!/^[a-z0-9-]{1,50}$/.test(slug)) return setErr("Code English me likho (jaise sharma-hardware)");
    if (sel.length === 0 && !line.trim()) return setErr("Kaam chuno ya poster ki line likho");

    const posterLine = line.trim() || lineFor(sel, cats);
    setBusy(true);
    try {
      await adminCall("/sources", "POST", {
        name: name.trim(), slug, shopType: shopTypeText(), categories: sel, posterLine,
      });
      await show(name.trim(), slug, posterLine);
      reset();
      load();
    } catch (e2) {
      if (e2.status === 401 || e2.status === 403) onError(e2);
      else setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const edit = (s) => {
    const known = SHOP_TYPES.find((x) => x.label === s.shopType);
    setName(s.name);
    setSlug(s.slug);
    setTypeKey(known ? known.key : s.shopType ? "custom" : "");
    setCustomType(known ? "" : s.shopType || "");
    setSel(s.categories || []);
    setLine(s.posterLine || lineFor(s.categories || [], cats));
    setLineTouched(!!s.posterLine);
    setEditing(true);
    setErr("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const downloadPlainQr = async () => {
    const url = await QRCode.toDataURL(srcUrl(preview.slug), { ...qrOptions, width: 1024 });
    download(url, `qr-${preview.slug}.png`);
  };

  const catName = (s) => cats.find((c) => c.slug === s)?.name_hi || s;

  return (
    <>
      {SITE.includes("localhost") && (
        <p className="warn">
          Abhi QR ka link <b>{SITE}</b> hai, ye sirf aapke computer par chalega. Print karne se pehle
          <code> VITE_SITE_URL </code> me asli domain daalo aur QR dobara banao.
        </p>
      )}

      <form className="form box" onSubmit={create}>
        <h2 className="sub">{editing ? "QR badlo" : "Naya QR / poster"}</h2>

        <label>Dukaan ya area ka naam
          <input
            value={name}
            onChange={(e) => { setName(e.target.value); if (!editing) setSlug(makeSlug(e.target.value)); }}
            placeholder="Sharma Hardware"
          />
        </label>
        <label>Code (English, tracking ke liye)
          <input value={slug} readOnly={editing} onChange={(e) => setSlug(makeSlug(e.target.value))} placeholder="sharma-hardware" />
        </label>
        <p className="hint">Naam Hindi me likhoge to code khali rahega, wahan English me khud likho.</p>

        <label>Dukaan ka type
          <select value={typeKey} onChange={(e) => pickType(e.target.value)}>
            <option value="">-- chuno --</option>
            {SHOP_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            <option value="custom">+ Naya type likhein</option>
          </select>
        </label>
        {typeKey === "custom" && (
          <label>Naya type<input value={customType} maxLength={40} onChange={(e) => setCustomType(e.target.value)} placeholder="Jaise: Glass / Aluminium" /></label>
        )}

        <p className="lbl">Is QR par kaun se kaam dikhane hain (5 tak)</p>
        <CategoryPicker categories={cats} selected={sel} onChange={applyCats} />
        <p className="hint">
          1 kaam chunoge to scan karte hi seedha usi kaam ka page khulega. 2 ya zyada chunoge to Home khulega aur upar "इस दुकान के लिए" me wahi kaam dikhenge.
        </p>

        <label>Poster ki badi line
          <input
            value={line}
            maxLength={80}
            onChange={(e) => { setLine(e.target.value); setLineTouched(true); }}
            placeholder="प्लंबर चाहिए?"
          />
        </label>
        <p className="hint">Ye line kaam chunne par apne aap banti hai. Aap jo likhoge wahi poster par aayega.</p>

        {err && <p className="err">{err}</p>}
        <div className="row">
          <button className="btn full" disabled={busy}>{busy ? "Ban raha hai..." : editing ? "Save aur poster" : "QR banao"}</button>
          {editing && <button type="button" className="btn full ghost" onClick={reset}>Raddh</button>}
        </div>
      </form>

      {preview && (
        <div className="box">
          <img className="poster" src={preview.poster} alt={`${preview.name} poster`} />
          <div className="row">
            <button className="btn full" onClick={() => download(preview.poster, `poster-${preview.slug}.png`)}>Poster download</button>
            <button className="btn full ghost" onClick={downloadPlainQr}>Sirf QR</button>
          </div>
          <p className="hint">Link: {srcUrl(preview.slug)}</p>
          <p className="hint">Print se pehle phone se scan karke zaroor test karo.</p>
        </div>
      )}

      <h2 className="group">Sab QR aur scan</h2>
      {!list && <p className="msg">Load ho raha hai...</p>}
      {list && list.length === 0 && <p className="msg">Abhi koi QR nahi bana</p>}
      {(list || []).map((s) => (
        <div className="crow" key={s._id}>
          <div>
            <strong>{s.name}</strong>
            <div className="dim">{[s.shopType, s.slug].filter(Boolean).join(" · ")}</div>
            {s.categories?.length > 0 && <div className="dim">{s.categories.map(catName).join(", ")}</div>}
            <div className="scans">{s.scans} scan · {s.calls} call · {s.whatsapp} WhatsApp</div>
          </div>
          <div className="cbtns">
            <button className="mini" onClick={() => show(s.name, s.slug, s.posterLine || lineFor(s.categories || [], cats) || "काम करने वाले चाहिए?")}>Poster</button>
            <button className="mini" onClick={() => edit(s)}>Badlo</button>
          </div>
        </div>
      ))}
      <button className="mini" onClick={load}>Refresh</button>
    </>
  );
}