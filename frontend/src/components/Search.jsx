import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";
import WorkerCard from "./WorkerCard";

export function SearchBar({ q, setQ }) {
  return (
    <input
      className="search big-search"
      type="search"
      placeholder={t("search")}
      value={q}
      maxLength={40}
      onChange={(e) => setQ(e.target.value)}
    />
  );
}

export function SearchResults({ q }) {
  const [res, setRes] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setRes(null);
    setFailed(false);
    let stale = false;
    const timer = setTimeout(() => {
      api(`/search?q=${encodeURIComponent(q.trim())}&town=${DEFAULT_TOWN}`)
        .then((r) => !stale && setRes(r))
        .catch(() => !stale && setFailed(true));
    }, 350); // typing ke beech me har akshar par search nahi
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q]);

  if (failed) return <p className="msg">{t("error")}</p>;
  if (!res) return <p className="msg">{t("searching")}</p>;
  if (res.categories.length === 0 && res.workers.length === 0) return <p className="msg">{t("noResult")}</p>;

  return (
    <>
      {res.categories.length > 0 && (
        <div className="chips">
          {res.categories.map((c) => (
            <Link key={c.slug} to={`/kaam/${c.slug}`} className="chip">{c.icon} {c.name_hi}</Link>
          ))}
        </div>
      )}
      {res.workers.map((w) => <WorkerCard key={w._id} w={w} />)}
    </>
  );
}