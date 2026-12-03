import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { adminCall } from "../utils/adminCall";
import CategoryPicker from "./CategoryPicker";
import { useToast } from "./Toasts";

const SITE = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
const CONTACT = import.meta.env.VITE_CONTACT || "";
const PAGE = 12;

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

async function loadQR() {
  const mod = await import("qrcode"); // jab zaroorat ho tabhi load
  return mod.default || mod;
}

// A5/A4 par print hone layak poster (1240 x 1754)
async function makePoster(name, slug, line) {
  const QRCode = await loadQR();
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
  const toast = useToast();
  const [cats, setCats] = useState([]);

  // form
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [location, setLocation] = useState("");
  const [typeKey, setTypeKey] = useState("");
  const [customType, setCustomType] = useState("");
  const [sel, setSel] = useState([]);
  const [line, setLine] = useState("");
  const [lineTouched, setLineTouched] = useState(false);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // history
  const [list, setList] = useState(null);
  const [preview, setPreview] = useState(null);
  const [q, setQ] = useState("");
  const [fcat, setFcat] = useState("");
  const [ftype, setFtype] = useState("");
  const [sort, setSort] = useState("new");
  const [page, setPage] = useState(1);
  const [view, setView] = useState(() => {
    try { return localStorage.getItem("qrView") || "grid"; } catch { return "grid"; }
  });

  const load = useCallback(() => {
    adminCall("/sources").then(setList).catch(onError);
  }, [onError]);

  useEffect(() => {
    api("/categories").then(setCats).catch(() => {});
    load();
  }, [load]);

  useEffect(() => { setPage(1); }, [q, fcat, ftype, sort]);

  const catName = useCallback((s) => cats.find((c) => c.slug === s)?.name_hi || s, [cats]);

  const changeView = (v) => {
    setView(v);
    try { localStorage.setItem("qrView", v); } catch { /* ignore */ }
  };

  /* ---------- form ---------- */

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
    setName(""); setSlug(""); setLocation(""); setTypeKey(""); setCustomType(""); setSel([]);
    setLine(""); setLineTouched(false); setEditing(false); setErr("");
  };

  const show = async (n, s, l) => {
    try {
      const poster = await makePoster(n, s, l);
      setPreview({ name: n, slug: s, poster });
    } catch {
      toast.error("Poster nahi ban paya, dobara try karo");
    }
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
        name: name.trim(), slug, location: location.trim(), shopType: shopTypeText(), categories: sel, posterLine,
      });
      toast.success(editing ? "QR update ho gaya" : "Poster download kar sakte ho", { title: editing ? "Badlav save" : "QR ban gaya" });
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
    setLocation(s.location || "");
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
    const QRCode = await loadQR();
    const url = await QRCode.toDataURL(srcUrl(preview.slug), { ...qrOptions, width: 1024 });
    download(url, `qr-${preview.slug}.png`);
  };

  const copyLink = async (s) => {
    try {
      await navigator.clipboard.writeText(srcUrl(s.slug));
      toast.info(srcUrl(s.slug), { title: "Link copy ho gaya" });
    } catch {
      toast.warn(srcUrl(s.slug), { title: "Copy nahi hua, link ye hai" });
    }
  };

  const posterOf = (s) => s.posterLine || lineFor(s.categories || [], cats) || "काम करने वाले चाहिए?";

  /* ---------- history: filter, sort, page ---------- */

  const typeOptions = useMemo(
    () => [...new Set((list || []).map((x) => x.shopType).filter(Boolean))].sort(),
    [list]
  );
  const catOptions = useMemo(
    () => [...new Set((list || []).flatMap((x) => x.categories || []))],
    [list]
  );

  const filtered = useMemo(() => {
    if (!list) return [];
    const s = q.trim().toLowerCase();
    let r = list.filter((x) => {
      if (fcat && !(x.categories || []).includes(fcat)) return false;
      if (ftype && (x.shopType || "") !== ftype) return false;
      if (!s) return true;
      const names = (x.categories || []).map(catName).join(" ");
      return [x.name, x.slug, x.shopType, x.location, names].some((v) => String(v || "").toLowerCase().includes(s));
    });
    if (sort === "scans") r = [...r].sort((a, b) => b.scans - a.scans);
    else if (sort === "name") r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    return r;
  }, [list, q, fcat, ftype, sort, catName]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * PAGE, cur * PAGE);

  const goPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

        <label>Location (mohalla ya elaka, chahiye to)
          <input value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} placeholder="Pahari Road, Karwi" />
        </label>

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
          <b>Jo kaam sabse pehle chuno, scan par wahi seedha khulega.</b> Baaki kaam upar chips me dikhte hain, aur "सारे काम" se poori list.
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

      <h2 className="group">Sab QR</h2>

      <div className="qh-bar">
        <label className="searchbox">
          <input placeholder="Dukaan, location ya code se khojo" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select value={fcat} onChange={(e) => setFcat(e.target.value)} aria-label="Kaam se filter">
          <option value="">Sab kaam</option>
          {catOptions.map((s) => <option key={s} value={s}>{catName(s)}</option>)}
        </select>
        <select value={ftype} onChange={(e) => setFtype(e.target.value)} aria-label="Dukaan ke type se filter">
          <option value="">Sab type</option>
          {typeOptions.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Kram">
          <option value="new">Naye pehle</option>
          <option value="scans">Zyada scan pehle</option>
          <option value="name">Naam A-Z</option>
        </select>
        <div className="seg" role="group" aria-label="Dikhne ka tareeka">
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => changeView("grid")}>Grid</button>
          <button type="button" className={view === "table" ? "on" : ""} onClick={() => changeView("table")}>Table</button>
        </div>
      </div>

      {!list && <p className="msg">Load ho raha hai...</p>}
      {list && list.length === 0 && <div className="empty">Abhi koi QR nahi bana</div>}
      {list && list.length > 0 && filtered.length === 0 && <div className="empty">Is khoj me koi QR nahi mila</div>}
      {list && filtered.length > 0 && <p className="resline">{filtered.length} QR</p>}

      {shown.length > 0 && view === "grid" && (
        <div className="qh-grid">
          {shown.map((s) => (
            <article className="qh-card" key={s._id}>
              <div className="qh-top">
                <div>
                  <div className="qh-name">{s.name}</div>
                  <div className="qh-sub">{[s.location, s.slug].filter(Boolean).join(" · ")}</div>
                </div>
                {s.shopType && <span className="pill">{s.shopType}</span>}
              </div>
              {s.categories?.length > 0 && (
                <div className="qh-chips">
                  {s.categories.map((c) => <span className="qh-chip" key={c}>{catName(c)}</span>)}
                </div>
              )}
              <div className="qh-stats">
                <div><b>{s.scans}</b><span>Scan</span></div>
                <div><b>{s.calls}</b><span>Call</span></div>
                <div><b>{s.whatsapp}</b><span>WhatsApp</span></div>
              </div>
              <div className="qh-act">
                <button className="rbtn primary" onClick={() => show(s.name, s.slug, posterOf(s))}>Poster</button>
                <button className="rbtn" onClick={() => edit(s)}>Badlo</button>
                <button className="rbtn" onClick={() => copyLink(s)}>Link</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {shown.length > 0 && view === "table" && (
        <div className="qtable-wrap">
          <table className="qtable">
            <thead>
              <tr>
                <th>Dukaan</th><th>Type</th><th>Location</th><th>Kaam</th>
                <th className="n">Scan</th><th className="n">Call</th><th className="n">WhatsApp</th><th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s._id}>
                  <td><b>{s.name}</b><div className="qh-sub">{s.slug}</div></td>
                  <td>{s.shopType || "-"}</td>
                  <td>{s.location || "-"}</td>
                  <td>{(s.categories || []).map(catName).join(", ") || "-"}</td>
                  <td className="n">{s.scans}</td>
                  <td className="n">{s.calls}</td>
                  <td className="n">{s.whatsapp}</td>
                  <td>
                    <div className="cbtns">
                      <button className="mini" onClick={() => show(s.name, s.slug, posterOf(s))}>Poster</button>
                      <button className="mini" onClick={() => edit(s)}>Badlo</button>
                      <button className="mini" onClick={() => copyLink(s)}>Link</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          <button className="rbtn" disabled={cur <= 1} onClick={() => goPage(cur - 1)}>← Pichla</button>
          <span>{cur} / {pages}</span>
          <button className="rbtn" disabled={cur >= pages} onClick={() => goPage(cur + 1)}>Agla →</button>
        </div>
      )}

      {preview && (
        <div className="drawer-wrap">
          <div className="overlay" onClick={() => setPreview(null)} />
          <aside className="drawer" role="dialog" aria-label="Poster">
            <div className="drawer-head">
              <h2>{preview.name}</h2>
              <button className="icon-btn" onClick={() => setPreview(null)} aria-label="Band karo">✕</button>
            </div>
            <img className="poster" src={preview.poster} alt={`${preview.name} poster`} />
            <div className="row">
              <button className="btn full" onClick={() => download(preview.poster, `poster-${preview.slug}.png`)}>Poster download</button>
              <button className="btn full ghost" onClick={downloadPlainQr}>Sirf QR</button>
            </div>
            <p className="hint">Link: {srcUrl(preview.slug)}</p>
            <p className="hint">Print se pehle phone se scan karke zaroor test karo.</p>
          </aside>
        </div>
      )}
    </>
  );
}