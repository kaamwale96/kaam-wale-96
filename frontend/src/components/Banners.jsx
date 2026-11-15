import { useEffect, useState } from "react";
import { api } from "../api";
import { t } from "../i18n";
import { trackAd } from "../utils/track";

let cache; // ek session me banners ek hi baar mangwao
const load = () => (cache ||= api("/banners").catch(() => []));

export default function BannerSlot({ placement }) {
  const [b, setB] = useState(null);

  useEffect(() => {
    load().then((list) => setB(list.find((x) => x.placement === placement) || null));
  }, [placement]);

  if (!b) return null;

  const body = (
    <>
      {b.type === "ad" && <span className="adtag">{t("ad")}</span>}
      {b.image?.url && <img src={b.image.url} alt={b.title || ""} loading="lazy" />}
      {b.title && <strong>{b.title}</strong>}
      {b.text && <p>{b.text}</p>}
    </>
  );

  return b.linkUrl ? (
    <a
      className={`banner ${b.type}`}
      href={b.linkUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={() => b.type === "ad" && trackAd(b._id)}
    >
      {body}
    </a>
  ) : (
    <div className={`banner ${b.type}`}>{body}</div>
  );
}