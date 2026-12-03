import { useEffect, useState } from "react";
import { t } from "../i18n";

const KEY = "pwa-dismissed-at";
const WEEK = 7 * 24 * 60 * 60 * 1000;

const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const dismissedRecently = () => {
  try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < WEEK; } catch { return false; }
};

export default function InstallPrompt() {
  const [hidden, setHidden] = useState(() => standalone() || dismissedRecently());
  const [evt, setEvt] = useState(() => window.__installEvt || null);
  const [help, setHelp] = useState(false);
  const ios = isIOS();

  useEffect(() => {
    const onReady = () => setEvt(window.__installEvt || null);
    const onInstalled = () => {
      window.__installEvt = null;
      setEvt(null);
      setHidden(true);
    };
    window.addEventListener("pwa-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("pwa-ready", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
    setHidden(true);
    setHelp(false);
  };

  const install = async () => {
    if (evt) {
      evt.prompt();
      const choice = await evt.userChoice.catch(() => null);
      window.__installEvt = null;
      setEvt(null);
      if (choice?.outcome === "accepted") setHidden(true);
      else dismiss();
    } else if (ios) {
      setHelp(true);
    }
  };

  // Browser install support nahi deta (ya pehle se install hai) to kuch nahi dikhta
  if (hidden || (!evt && !ios)) return null;

  return (
    <>
      <div className="pwa-wrap">
        <button className="pwa-btn" onClick={install}>
          <span className="pwa-ico" aria-hidden="true">📲</span>
          <span className="pwa-txt">
            <b>{t("installBtn")}</b>
            <small>{t("installSub")}</small>
          </span>
        </button>
        <button className="pwa-x" onClick={dismiss} aria-label={t("installClose")}>×</button>
      </div>

      {help && (
        <div className="pwa-sheet-wrap">
          <div className="pwa-overlay" onClick={() => setHelp(false)} />
          <div className="pwa-sheet" role="dialog" aria-label={t("installIosTitle")}>
            <h3>{t("installIosTitle")}</h3>
            <ol>
              <li>{t("installIos1")}</li>
              <li>{t("installIos2")}</li>
              <li>{t("installIos3")}</li>
            </ol>
            <button className="btn full" onClick={() => setHelp(false)}>{t("installClose")}</button>
          </div>
        </div>
      )}
    </>
  );
}