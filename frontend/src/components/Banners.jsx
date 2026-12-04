import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { t } from "../i18n";
import { fit } from "../utils/format";
import { trackAd, trackAdView } from "../utils/track";

let cache; // ek session me banners ek hi baar mangwao
const load = () => (cache ||= api("/banners").catch(() => []));

export default function BannerSlot({ placement }) {
  const [b, setB] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    load().then((list) => setB(list.find((x) => x.placement === placement) || null));
  }, [placement]);

  useEffect(() => {
    if (!b || !ref.current) return;
    if (!("IntersectionObserver" in window)) {
      trackAdView(b._id);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackAdView(b._id);
          io.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [b]);

  if (!b) return null;

  const body = (
    <>
      {b.type === "ad" && <span className="adtag">{t("ad")}</span>}
      {b.image?.url && <img src={fit(b.image.url, 900)} alt={b.title || ""} loading="lazy" decoding="async" />}
      {b.title && <strong>{b.title}</strong>}
      {b.text && <p>{b.text}</p>}
    </>
  );

  return b.linkUrl ? (
    <a
      ref={ref}
      className={`banner ${b.type}`}
      href={b.linkUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={() => trackAd(b._id)}
    >
      {body}
    </a>
  ) : (
    <div ref={ref} className={`banner ${b.type}`}>{body}</div>
  );
}