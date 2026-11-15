import { useState } from "react";
import { api } from "../api";
import { t } from "../i18n";
import { compressImage } from "../utils/image";
import { thumb } from "../utils/format";

export default function PhotoPicker({
  value, onChange, admin = false, folder = "workers", maxSide = 800, camera = true, hint,
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      const blob = await compressImage(file, maxSide);
      const fd = new FormData();
      fd.append("photo", blob, "photo.jpg");
      const headers = admin ? { Authorization: `Bearer ${localStorage.getItem("adminToken")}` } : undefined;
      const r = await api(admin ? `/admin/upload?folder=${folder}` : "/upload-photo", { method: "POST", body: fd, headers });
      onChange({ url: r.url, publicId: r.publicId });
    } catch (e2) {
      setErr([400, 413, 429, 502, 503].includes(e2.status) ? e2.message : t("photoErr"));
    } finally {
      setBusy(false);
    }
  };

  const text = hint === undefined ? t("photoHint") : hint;

  return (
    <div className="photopick">
      {value?.url && <img className="avatar" src={thumb(value.url, 200)} alt="" width={200} height={200} />}
      <div className="photobtns">
        {camera && (
          <label className="btn ghost small">
            {t("photoCamera")}
            <input type="file" accept="image/*" capture={admin ? "environment" : "user"} onChange={pick} disabled={busy} hidden />
          </label>
        )}
        <label className="btn ghost small">
          {t("photoGallery")}
          <input type="file" accept="image/*" onChange={pick} disabled={busy} hidden />
        </label>
        {value && !busy && <button type="button" className="link2" onClick={() => onChange(null)}>{t("photoRemove")}</button>}
      </div>
      {busy && <p className="hint">{t("photoBusy")}</p>}
      {text && <p className="hint">{text}</p>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}