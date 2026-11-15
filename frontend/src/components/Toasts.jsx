import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import "../toasts.css";

const ToastCtx = createContext(null);

const noop = () => {};
const FALLBACK = { success: noop, danger: noop, warn: noop, info: noop, error: noop, dismiss: noop };

// Kisi bhi component me: const toast = useToast(); toast.success("Ho gaya", { title: "Safal" })
export const useToast = () => useContext(ToastCtx) || FALLBACK;

const ICON = {
  success: <path d="M5 12.5l4.5 4.5L19 7" />,
  danger: <path d="M6 6l12 12M18 6 6 18" />,
  warn: <path d="M12 7v6M12 17h.01" />,
  info: <path d="M12 11v6M12 7h.01" />,
  error: <path d="M12 7v6M12 17h.01" />,
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setItems((l) => l.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (kind, message, opts = {}) => {
      const text = String(message || "").slice(0, 200);
      if (!text && !opts.title) return;
      const id = ++seq.current;
      const ms = opts.ms ?? (kind === "error" ? 6500 : 4200);

      setItems((l) => {
        // wahi popup pehle se dikh raha ho to dobara nahi
        if (l.some((x) => x.kind === kind && x.message === text && x.title === opts.title)) return l;
        return [...l.slice(-2), { id, kind, message: text, title: opts.title, action: opts.action, ms }];
      });
      setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (m, o) => push("success", m, o),
      danger: (m, o) => push("danger", m, o),
      warn: (m, o) => push("warn", m, o),
      info: (m, o) => push("info", m, o),
      error: (m, o) => push("error", m, o),
      dismiss,
    }),
    [push, dismiss]
  );

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="tst-wrap" aria-live="polite">
        {items.map((x) => (
          <div
            key={x.id}
            className={`tst ${x.kind}`}
            role={x.kind === "error" ? "alert" : "status"}
            style={{ "--ms": `${x.ms}ms` }}
          >
            <span className="tst-ico">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {ICON[x.kind]}
              </svg>
            </span>
            <div className="tst-body">
              {x.title && <div className="tst-title">{x.title}</div>}
              {x.message && <div className={`tst-msg ${x.title ? "" : "solo"}`}>{x.message}</div>}
              {x.action && (
                <button className="tst-act" onClick={() => { x.action.onClick(); dismiss(x.id); }}>
                  {x.action.label}
                </button>
              )}
            </div>
            <button className="tst-x" onClick={() => dismiss(x.id)} aria-label="Band karo">×</button>
            <span className="tst-bar" />
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}