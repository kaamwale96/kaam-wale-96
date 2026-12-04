import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { api } from "./api";
import { APP_NAME, DEFAULT_TOWN } from "./config";
import { t } from "./i18n";
import { getVid, isAdminSession } from "./utils/session";
import BannerSlot from "./components/Banners";
import InstallPrompt from "./components/InstallPrompt";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import WorkerPage from "./pages/WorkerPage";

import Help from "./pages/Help";

// Admin ka code sirf tab download hota hai jab admin page khule (customer ka page halka rehta hai)
const Admin = lazy(() => import("./pages/Admin"));
const Join = lazy(() => import("./pages/Join"));

const SRC_RE = /^[a-z0-9-]{1,50}$/;

const readSrc = () => {
  const raw = (new URLSearchParams(window.location.search).get("src") || "").toLowerCase();
  return SRC_RE.test(raw) ? raw : null;
};

// URL me ?src=dukaan hai aur hum home par hain: seedha us dukaan ke kaam par jana hai
const wantsShop = () => !!readSrc() && window.location.pathname === "/" && !isAdminSession();

let entry = null; // StrictMode me bhi poora kaam ek hi baar ho

function runEntry() {
  if (entry) return entry;
  entry = (async () => {
    const src = readSrc();

    if (!isAdminSession() && !window.location.pathname.startsWith("/admin")) {
      let first = true;
      try {
        first = !sessionStorage.getItem("entered"); // ek session = ek visit
        sessionStorage.setItem("entered", "1");
        if (src) sessionStorage.setItem("src", src);
      } catch { /* private mode */ }

      if (first) {
        api("/visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vid: getVid(), src, page: window.location.pathname.slice(0, 30) }),
        }).catch(() => { });
      }
    }

    if (!wantsShop()) return null;

    try {
      const [shop, live] = await Promise.all([
        api(`/source/${src}`),
        api(`/categories?live=1&town=${DEFAULT_TOWN}`),
      ]);
      const ok = new Set(live.map((c) => c.slug));
      const categories = (shop.categories || []).filter((c) => ok.has(c)); // sirf wahi jinme worker hain
      if (categories.length === 0) return null;
      sessionStorage.setItem("shop", JSON.stringify({ name: shop.name, categories }));
      return `/kaam/${categories[0]}`; // pehla impression: seedha wahi kaam
    } catch {
      return null; // koi dikkat ho to normal home khule
    }
  })();
  return entry;
}

function useEntry() {
  const navigate = useNavigate();
  const [entering, setEntering] = useState(wantsShop);

  useEffect(() => {
    let alive = true;
    let late = false;
    const timer = setTimeout(() => {
      late = true; // bahut der lagi: home dikha do, baad me achanak page mat badlo
      if (alive) setEntering(false);
    }, 10000);

    runEntry().then((target) => {
      if (!alive) return;
      clearTimeout(timer);
      if (target && !late) navigate(target, { replace: true });
      setEntering(false);
    });

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [navigate]);

  return entering;
}

function Splash() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="splash" role="status">
      <span className="logo big" aria-hidden="true">🛠️</span>
      <b>{APP_NAME}</b>
      <p>{t("entering")}</p>
      {slow && <p className="slow">{t("enteringSlow")}</p>}
      <i className="spin" />
    </div>
  );
}

function CategoryRoute() {
  const { slug } = useParams();
  return <CategoryPage key={slug} slug={slug} />; // slug badalte hi page naya ban jaye
}

export default function App() {
  const entering = useEntry();
  const { pathname } = useLocation();

  if (pathname.startsWith("/admin")) {
    return (
      <Suspense fallback={<p style={{ padding: 24, textAlign: "center" }}>लोड हो रहा है...</p>}>
        <Admin />
      </Suspense>
    );
  }

  return (
    <div className="shell cx">
      <div className="app">
                <header className="top">
          <div className="top-row">
            <Link to="/" className="brand">
              <span className="logo" aria-hidden="true">🛠️</span>
              {APP_NAME}
            </Link>
            {pathname !== "/join" && (
              <Link to="/join" className="join-top" aria-label={t("joinCta")}>
                <span className="jt-ico" aria-hidden="true">+</span>
                <span className="jt-txt">
                  <b>{t("joinTop")}</b>
                  <small>{t("joinTopSub")}</small>
                </span>
              </Link>
            )}
          </div>
          <p>{t("tagline")}</p>
        </header>
        <BannerSlot placement="top" />
        <main>
          {entering ? (
            <Splash />
          ) : (
            <Suspense fallback={<p className="msg">{t("loading")}</p>}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/kaam/:slug" element={<CategoryRoute />} />
                <Route path="/worker/:id" element={<WorkerPage />} />
                <Route path="/join" element={<Join />} />
                <Route path="/help" element={<Help />} />
                <Route path="*" element={<p className="msg">पेज नहीं मिला</p>} />
              </Routes>
            </Suspense>
          )}
        </main>
        <footer className="foot">
          <Link to="/help">{t("helpLink")}</Link>
        </footer>
      </div>
      <InstallPrompt />
    </div>
  );
}