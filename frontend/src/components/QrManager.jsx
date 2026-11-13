import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { adminCall } from "../utils/adminCall";

const SITE = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
const CONTACT = import.meta.env.VITE_CONTACT || "";

const makeSlug = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

const srcUrl = (slug) => `${SITE}/?src=${slug}`;

const qrOptions = { margin: 1, errorCorrectionLevel: "H" };

function drawLine(ctx, text, y, size, color, weight = "700") {
  const font = (n) => `${weight} ${n}px "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`;
  let s = size;
  ctx.font = font(s);
  while (ctx.measureText(text).width > 1040 && s > 20) { s -= 2; ctx.font = font(s); }
  ctx.fillStyle = color;
  ctx.fillText(text, 620, y);
}

// A5/A4 par print hone layak poster (1240 x 1754)
async function makePoster(name, slug) {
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

  drawLine(ctx, "कोई भी काम करने वाला चाहिए?", 200, 96, "#0b6b3a", "800");
  drawLine(ctx, "मिस्त्री, इलेक्ट्रीशियन, प्लंबर, ट्यूशन और बहुत कुछ", 320, 52, "#333", "600");
  drawLine(ctx, "स्कैन करें और सीधे कॉल करें", 430, 66, "#1c1c1c");

  ctx.drawImage(img, 240, 500, 760, 760);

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
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [list, setList] = useState(null);
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminCall("/sources").then(setList).catch(onError);
  }, [onError]);

  useEffect(load, [load]);

  const show = async (n, s) => {
    const poster = await makePoster(n, s);
    setPreview({ name: n, slug: s, poster });
  };

  const create = async (e) => {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("Dukaan ya area ka naam likho");
    if (!/^[a-z0-9-]{1,50}$/.test(slug)) return setErr("Code English me likho (jaise sharma-hardware)");

    setBusy(true);
    try {
      await adminCall("/sources", "POST", { name: name.trim(), slug });
      await show(name.trim(), slug);
      setName(""); setSlug("");
      load();
    } catch (e2) {
      if (e2.status === 401 || e2.status === 403) onError(e2);
      else setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const downloadPlainQr = async () => {
    const url = await QRCode.toDataURL(srcUrl(preview.slug), { ...qrOptions, width: 1024 });
    download(url, `qr-${preview.slug}.png`);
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
        <h2 className="sub">Naya QR / poster</h2>
        <label>Dukaan ya area ka naam
          <input
            value={name}
            onChange={(e) => { setName(e.target.value); setSlug(makeSlug(e.target.value)); }}
            placeholder="Sharma Hardware"
          />
        </label>
        <label>Code (English, tracking ke liye)
          <input value={slug} onChange={(e) => setSlug(makeSlug(e.target.value))} placeholder="sharma-hardware" />
        </label>
        <p className="hint">Naam Hindi me likhoge to code khali rahega, wahan English me khud likho.</p>
        {err && <p className="err">{err}</p>}
        <button className="btn full" disabled={busy}>{busy ? "Ban raha hai..." : "QR banao"}</button>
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
            <div className="dim">{s.slug}</div>
          </div>
          <div className="cbtns">
            <span className="scans">{s.scans} scan</span>
            <button className="mini" onClick={() => show(s.name, s.slug)}>Poster</button>
          </div>
        </div>
      ))}
      <button className="mini" onClick={load}>Refresh</button>
    </>
  );
}