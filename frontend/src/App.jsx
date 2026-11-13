import { useEffect } from "react";

import { Routes, Route, Link } from "react-router-dom";
import { api } from "./api";
import { APP_NAME } from "./config";
import { t } from "./i18n";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import Join from "./pages/Join";
import Admin from "./admin/Admin";
// QR scan track: ?src=sharma-hardware
function useTrackSource() {
  useEffect(() => {
    const src = new URLSearchParams(window.location.search).get("src");
    if (!src || sessionStorage.getItem("tracked")) return;
    sessionStorage.setItem("tracked", "1"); // refresh par dobara count na ho
    api("/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ src, page: "home" }),
    }).catch(() => {});
  }, []);
}

export default function App() {
  useTrackSource();
  return (
    <div className="app">
      <header className="top">
        <Link to="/" className="brand">{APP_NAME}</Link>
        <p>{t("tagline")}</p>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kaam/:slug" element={<CategoryPage />} />
          <Route path="/join" element={<Join />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<p className="msg">पेज नहीं मिला</p>} />
        </Routes>
      </main>
    </div>
  );
}