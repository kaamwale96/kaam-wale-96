import { Fragment, useEffect, useState } from "react";
import { swr } from "../utils/cache";
import { Link } from "react-router-dom";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";
import WorkerCard from "../components/WorkerCard";
import BannerSlot from "../components/Banners";
import SearchSelect from "../components/SearchSelect";

export default function CategoryPage({ slug }) {
  const [cat, setCat] = useState(null);
  const [areas, setAreas] = useState([]);
  const [area, setArea] = useState("");
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchPage = (p) =>
    api(`/workers?town=${DEFAULT_TOWN}&category=${slug}&page=${p}${area ? `&area=${area}` : ""}`);

  useEffect(() => {
    swr("/categories", (cats) => {
      setAllCats(cats);
      setCat(cats.find((c) => c.slug === slug) || null);
    });
    swr(`/areas?town=${DEFAULT_TOWN}`, setAreas);
  }, [slug]);

  const load = () => {
    setFailed(false);
    setItems(null);
    fetchPage(1)
      .then((data) => {
        setItems(data.items);
        setPage(1);
        setPages(data.pages || 1);
      })
      .catch(() => setFailed(true));
  };

  useEffect(load, [area]);

  const loadMore = () => {
    setLoadingMore(true);
    fetchPage(page + 1)
      .then((data) => {
        setItems((prev) => [...prev, ...data.items]);
        setPage(page + 1);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoadingMore(false));
  };

  return (
    <>
      <Link to="/" className="back">{t("back")}</Link>

      {cat && <h1 className="title">{cat.icon} {cat.name_hi}</h1>}

      {areas.length > 0 && (
        <div style={{ margin: "4px 0 10px" }}>
          <SearchSelect
            options={areas.map((a) => ({ value: a._id, label: a.name }))}
            value={area}
            onChange={setArea}
            emptyLabel={t("allAreas")}
            placeholder={t("allAreas")}
          />
        </div>
      )}
      {failed && (
        <div className="msg">
          <p>{t("error")}</p>
          <button className="btn" onClick={load}>{t("retry")}</button>
        </div>
      )}

      {!items && !failed && (
        <>
          <p className="sr">{t("loading")}</p>
          {[0, 1, 2].map((i) => <div key={i} className="skel-card" aria-hidden="true" />)}
        </>
      )}
      {items && !cat && items.length === 0 && <p className="msg">{t("notFound")}</p>}
      {items && cat && items.length === 0 && <p className="msg">{t("noWorkers")}</p>}

      {items && items.length > 0 && (
        <>
          <p className="safety">{t("safety")}</p>
          {items.map((w, i) => (
            <Fragment key={w._id}>
              <WorkerCard w={w} />
              {i === 2 && <BannerSlot placement="list" />}
            </Fragment>
          ))}

          {page < pages && (
            <button className="btn more" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? t("loading") : t("loadMore")}
            </button>
          )}
        </>
      )}

      <Link to="/" className="back">{t("allCats")}</Link>
    </>
  );
}