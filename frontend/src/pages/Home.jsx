import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";
import { SearchBar, SearchResults } from "../components/Search";
import BannerSlot from "../components/Banners";

function readShop() {
  try { return JSON.parse(sessionStorage.getItem("shop")); } catch { return null; }
}

function Tile({ c, hot = false }) {
  return (
    <Link to={`/kaam/${c.slug}`} className={`cat${hot ? " hot" : ""}`} data-g={c.group.slug}>
      <span className="icon">{c.icon}</span>
      <span>{c.name_hi}</span>
    </Link>
  );
}

function TileSkeleton() {
  return (
    <div className="grid" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="cat skel" />)}
    </div>
  );
}

export default function Home() {
  const [cats, setCats] = useState(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");

  const load = () => {
    setFailed(false);
    setCats(null);
    api(`/categories?live=1&town=${DEFAULT_TOWN}`).then(setCats).catch(() => setFailed(true));
  };
  useEffect(load, []);

  // QR wali dukaan ki categories, sabse upar
  const shop = readShop();
  const shopCats = shop && cats ? cats.filter((c) => shop.categories.includes(c.slug)) : [];

  const groups = [];
  (cats || []).forEach((c) => {
    let g = groups.find((x) => x.slug === c.group.slug);
    if (!g) groups.push((g = { slug: c.group.slug, name: c.group.name_hi, items: [] }));
    g.items.push(c);
  });

  const searching = q.trim().length >= 2;

  return (
    <>
      <h1 className="title">{t("pickWork")}</h1>
      <SearchBar q={q} setQ={setQ} />

      {searching ? (
        <SearchResults q={q} />
      ) : (
        <>
          {failed && (
            <div className="msg">
              <p>{t("error")}</p>
              <button className="btn" onClick={load}>{t("retry")}</button>
            </div>
          )}
          {!cats && !failed && (
            <>
              <p className="sr">{t("loading")}</p>
              <TileSkeleton />
            </>
          )}
          {cats && cats.length === 0 && <p className="msg">{t("empty")}</p>}

          {shopCats.length > 0 && (
            <section>
              <h2 className="group">{t("shopFor")}</h2>
              <div className="grid">
                {shopCats.map((c) => <Tile key={c.slug} c={c} hot />)}
              </div>
            </section>
          )}

          {groups.map((g, i) => (
            <section key={g.slug} data-g={g.slug}>
              <h2 className="group">{g.name}</h2>
              <div className="grid">
                {g.items.map((c) => <Tile key={c.slug} c={c} />)}
              </div>
              {i === 0 && <BannerSlot placement="home" />}
            </section>
          ))}

          <p className="note">{t("freeLine")}</p>
          <Link className="join" to="/join">{t("joinCta")}</Link>
        </>
      )}
    </>
  );
}