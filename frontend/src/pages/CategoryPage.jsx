import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";
import WorkerCard from "../components/WorkerCard";

export default function CategoryPage() {
  const { slug } = useParams();
  const [cat, setCat] = useState(null);
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchPage = (p) =>
    api(`/workers?town=${DEFAULT_TOWN}&category=${slug}&page=${p}`);

  const load = () => {
    setFailed(false);
    setItems(null);
    Promise.all([api("/categories"), fetchPage(1)])
      .then(([cats, data]) => {
        setCat(cats.find((c) => c.slug === slug) || null);
        setItems(data.items);
        setPage(1);
        setPages(data.pages || 1);
      })
      .catch(() => setFailed(true));
  };

  useEffect(load, [slug]);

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

      {cat && (
        <h1 className="title">
          {cat.icon} {cat.name_hi}
        </h1>
      )}

      {failed && (
        <div className="msg">
          <p>{t("error")}</p>
          <button className="btn" onClick={load}>{t("retry")}</button>
        </div>
      )}

      {!items && !failed && <p className="msg">{t("loading")}</p>}

      {items && !cat && items.length === 0 && <p className="msg">{t("notFound")}</p>}
      {items && cat && items.length === 0 && <p className="msg">{t("noWorkers")}</p>}

      {items && items.length > 0 && (
        <>
          <p className="safety">{t("safety")}</p>
          {items.map((w) => <WorkerCard key={w._id} w={w} />)}

          {page < pages && (
            <button className="btn more" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? t("loading") : t("loadMore")}
            </button>
          )}
        </>
      )}
    </>
  );
}