import { useEffect } from "react";
import { Routes, Route, Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { api } from "./api";
import { APP_NAME, DEFAULT_TOWN } from "./config";
import { t } from "./i18n";
import { getVid, isAdminSession } from "./utils/session";
import BannerSlot from "./components/Banners";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import WorkerPage from "./pages/WorkerPage";
import Join from "./pages/Join";
import Help from "./pages/Help";
import Admin from "./pages/Admin";

const SRC_RE = /^[a-z0-9-]{1,50}$/;

// Session ki pehli entry par: visit gino, aur QR se aaye ho to seedha us kaam ka page kholo
function useEntry() {
  const navigate = useNavigate();

  useEffect(() => {
    if (window.location.pathname.startsWith("/admin") || isAdminSession()) return; // admin ki visit count nahi
    try {
      if (sessionStorage.getItem("entered")) return;
      sessionStorage.setItem("entered", "1");
    } catch { /* private mode */ }

    const raw = (new URLSearchParams(window.location.search).get("src") || "").toLowerCase();
    const src = SRC_RE.test(raw) ? raw : null;
    if (src) {
      try { sessionStorage.setItem("src", src); } catch { /* ignore */ }
    }

    api("/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vid: getVid(), src, page: window.location.pathname.slice(0, 30) }),
    }).catch(() => { });

    if (!src || window.location.pathname !== "/") return;

    // is dukaan ki categories (jinme sach me worker hain) nikalo
    Promise.all([api(`/source/${src}`), api(`/categories?live=1&town=${DEFAULT_TOWN}`)])
      .then(([shop, live]) => {
        const ok = new Set(live.map((c) => c.slug));
        const categories = shop.categories.filter((c) => ok.has(c));
        if (categories.length === 1) {
          navigate(`/kaam/${categories[0]}`, { replace: true }); // pehla impression: seedha wahi kaam
        } else if (categories.length > 1) {
          sessionStorage.setItem("shop", JSON.stringify({ name: shop.name, categories }));
          window.dispatchEvent(new Event("shop-set"));
        }
      })
      .catch(() => { });
  }, [navigate]);
}

function CategoryRoute() {
  const { slug } = useParams();
  return <CategoryPage key={slug} slug={slug} />; // slug badalte hi page naya ban jaye
}

export default function App() {
  useEntry();
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin");

  if (isAdmin) return <Admin />; // admin ka apna layout hai

  return (
    <div className="shell cx">
      <div className="app">
        <header className="top">
          <Link to="/" className="brand">
            <span className="logo" aria-hidden="true">🛠️</span>
            {APP_NAME}
          </Link>
          <p>{t("tagline")}</p>
        </header>
        <BannerSlot placement="top" />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/kaam/:slug" element={<CategoryRoute />} />
            <Route path="/worker/:id" element={<WorkerPage />} />
            <Route path="/join" element={<Join />} />
            <Route path="/help" element={<Help />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<p className="msg">पेज नहीं मिला</p>} />
          </Routes>
        </main>
        <footer className="foot">
          <Link to="/help">{t("helpLink")}</Link>
        </footer>
      </div>
    </div>
  );
}