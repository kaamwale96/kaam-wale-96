import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { t } from "../i18n";

export default function JoinCard() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  // Screen par aate hi uthkar aaye, taaki nazar paade
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className={`join-card ${seen ? "in" : ""}`} aria-label={t("joinCta")}>
      <div className="jc-head">
        <span className="jc-bob" aria-hidden="true">👷</span>
        <div>
          <h2>{t("joinCardTitle")}</h2>
          <p>{t("joinCardSub")}</p>
        </div>
      </div>

      <ul className="jc-perks">
        <li>{t("jcPerk1")}</li>
        <li>{t("jcPerk2")}</li>
        <li>{t("jcPerk3")}</li>
      </ul>

      <Link to="/join" className="jc-btn">
        <span>{t("joinCardBtn")}</span>
        <i className="jc-arrow" aria-hidden="true">→</i>
      </Link>
    </section>
  );
}