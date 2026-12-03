import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import "../admin.css";
import WorkerForm from "../components/WorkerForm";
import PhotoPicker from "../components/PhotoPicker";
import CategoryManager from "../components/CategoryManager";
import QrManager from "../components/QrManager";
import StatsPanel from "../components/admin/StatsPanel";
import BannerManager from "../components/admin/BannerManager";
import HelpInbox from "../components/admin/HelpInbox";
import BackupPanel from "../components/admin/BackupPanel";
import Icon from "../components/admin/Icon";
import { useToast } from "../components/Toasts";
import { adminCall, adminRole } from "../utils/adminCall";
import { rateText, telLink, thumb } from "../utils/format";

function Login({ onLogin }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await api("/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("adminToken", r.token);
      onLogin();
    } catch (e2) {
      setErr(e2.message);
      toast.error(e2.message, { title: "Login nahi hua" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm">
      <div className="login-wrap">
        <form className="form login-card" onSubmit={submit}>
          <div className="brandrow"><span className="mark">K</span><div><b>Kaam Wale 96</b><small>Admin</small></div></div>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
          {err && <p className="err">{err}</p>}
          <button className="btn full" disabled={busy}>{busy ? "Login ho raha hai..." : "Login"}</button>
        </form>
      </div>
    </div>
  );
}

const STATUS_TABS = [
  ["pending", "Pending"],
  ["approved", "Live"],
  ["banned", "Banned"],
  ["removed", "Removed"],
  ["rejected", "Rejected"],
  ["all", "Sab"],
];
const STATUS_LABEL = { pending: "Pending", approved: "Live", banned: "Banned", removed: "Removed", rejected: "Rejected" };
const EMPTY_TEXT = {
  pending: "Koi pending nahi. Sab clear.",
  approved: "Abhi koi live worker nahi.",
  banned: "Koi banned nahi.",
  removed: "Koi removed nahi.",
  rejected: "Koi rejected nahi.",
  all: "Koi nahi mila.",
};
const TITLES = {
  dash: ["Overview", "Site aur workers ka poora hisaab"],
  workers: ["Workers", "Pending approve karo, live workers sambhalo"],
  help: ["Help inbox", "Customers ki shikayat"],
  cats: ["Categories", "Kaam ke type aur group"],
  banners: ["Banners", "Site par message aur ads"],
  qr: ["QR aur posters", "Dukaan ke QR, poster aur scan count"],
  backup: ["Backup aur Export", "Poora data apne computer par download karo"],
};
const PULSE_MS = 45000;

function Dashboard({ onLogout }) {
  const isSuper = adminRole() === "superAdmin";
  const toast = useToast();

  const [view, setView] = useState("dash");
  const [status, setStatus] = useState("pending");
  const [cat, setCat] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, pages: 1 });
  const [counts, setCounts] = useState(null);
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [list, setList] = useState(null);
  const [stats, setStats] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState(null);
  const reqId = useRef(0);
  const loadRef = useRef(() => {});
  const lastPulse = useRef(null);

  const handleErr = useCallback(
    (e) => {
      if (e.status === 401) {
        toast.warn("Login expire ho gaya, dobara login karo", { title: "Session khatam" });
        onLogout();
        return;
      }
      const offline = e.name === "TypeError";
      toast.error(
        offline ? "Internet ya server check karo" : e.message === "error" ? "Kuch gadbad ho gayi" : e.message,
        { title: "Nahi ho paya" }
      );
    },
    [onLogout, toast]
  );

  const refreshStats = useCallback(() => {
    adminCall("/stats").then(setStats).catch(handleErr);
  }, [handleErr]);

  useEffect(refreshStats, [refreshStats]);

  const go = useCallback((v, st) => {
    setView(v);
    if (st) setStatus(st);
    setCat("");
    setPage(1);
    setMoreOpen(false);
    window.scrollTo(0, 0);
  }, []);

  const changeStatus = (k) => { setStatus(k); setCat(""); setPage(1); };
  const changeCat = (slug) => { setCat(slug); setPage(1); };
  const goPage = (p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); };

  // search me har akshar par request nahi, 300ms ruk kar
  useEffect(() => {
    const id = setTimeout(() => setDq(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => { setPage(1); }, [dq]);

  // filter, search ya page badle to list saaf
  useEffect(() => {
    setList(null);
    setOpenId(null);
  }, [view, status, dq, cat, page]);

  const load = useCallback(() => {
    if (view !== "workers") return;
    const id = ++reqId.current;
    const st = status === "all" ? "" : status;
    adminCall(`/workers?status=${st}&q=${encodeURIComponent(dq)}&category=${cat}&page=${page}`)
      .then((r) => {
        if (id !== reqId.current) return;
        if (r.items.length === 0 && page > 1) { setPage((p) => p - 1); return; } // aakhri page khali ho gaya
        setList(r.items);
        setMeta({ total: r.total, pages: r.pages });
      })
      .catch(handleErr);
  }, [view, status, dq, cat, page, handleErr]);

  useEffect(load, [load]);
  useEffect(() => { loadRef.current = load; });

  const loadCounts = useCallback(() => {
    if (view !== "workers") return;
    const st = status === "all" ? "" : status;
    adminCall(`/worker-counts?status=${st}`).then(setCounts).catch(handleErr);
  }, [view, status, handleErr]);

  useEffect(loadCounts, [loadCounts]);

  // Naya worker request ya shikayat aaye to popup (har 45 sec, sirf jab tab dikh raha ho)
  useEffect(() => {
    let alive = true;

    const tick = async () => {
      if (document.hidden) return;
      try {
        const p = await adminCall("/pulse");
        if (!alive) return;
        const prev = lastPulse.current;
        lastPulse.current = p;
        if (!prev) return; // pehli baar sirf gino, popup nahi

        if (p.pending > prev.pending) {
          const n = p.pending - prev.pending;
          toast.info(`${n} naya worker approval ke liye aaya`, {
            title: "Nayi request",
            ms: 9000,
            action: { label: "Dekho", onClick: () => go("workers", "pending") },
          });
          refreshStats();
          loadRef.current();
        }
        if (p.reports > prev.reports) {
          toast.warn(`${p.reports - prev.reports} nayi shikayat aayi`, {
            title: "Shikayat",
            ms: 9000,
            action: { label: "Dekho", onClick: () => go("help") },
          });
          refreshStats();
        }
      } catch {
        /* network ruka to chup rahe, agli baar phir dekhega */
      }
    };

    tick();
    const id = setInterval(tick, PULSE_MS);
    const onVis = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [toast, go, refreshStats]);

  // panel khule to Esc se band ho, aur piche ka page scroll na kare
  const overlayOpen = addOpen || moreOpen || !!editing;
  useEffect(() => {
    if (!overlayOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") { setAddOpen(false); setMoreOpen(false); setEditing(null); }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [overlayOpen]);

  const done = () => { load(); loadCounts(); refreshStats(); };

  // spec = [popup ka rang, heading, message]
  const act = async (x, action, spec, body) => {
    try {
      await adminCall(`/workers/${x._id}/${action}`, "POST", body);
      toast[spec[0]](spec[2], { title: spec[1] });
      done();
    } catch (e) { handleErr(e); }
  };

  const patch = async (x, body, spec) => {
    try {
      await adminCall(`/workers/${x._id}`, "PATCH", body);
      if (spec) toast[spec[0]](spec[2], { title: spec[1] });
      done();
    } catch (e) { handleErr(e); }
  };

  const ban = (x) => {
    const reason = window.prompt(`${x.name} ko ban karne ki wajah likho:`);
    if (reason === null) return; // raddh kiya
    if (!reason.trim()) {
      toast.warn("Wajah likhe bina ban nahi hota", { title: "Ban nahi hua" });
      return;
    }
    act(x, "ban", ["danger", "Ban ho gaya", `${x.name} ko ban kar diya`], { reason });
  };

  const remove = (x) => {
    if (window.confirm(`${x.name} ne number hatane ko kaha hai? Site se hata dein? (wapas la sakte ho)`)) {
      act(x, "remove", ["warn", "Site se hata diya", `${x.name} ab site par nahi dikhega. Removed me hai, wapas la sakte ho`]);
    }
  };

  const del = async (x) => {
    if (!window.confirm(`${x.name} ko hamesha ke liye delete? Photo aur shikayat bhi hat jayengi. Wapas nahi aayega.`)) return;
    try {
      await adminCall(`/workers/${x._id}`, "DELETE");
      toast.danger(`${x.name} ka sara data hat gaya`, { title: "Hamesha ke liye delete" });
      done();
    } catch (e) { handleErr(e); }
  };

  const addWorker = async (payload) => {
    try {
      await adminCall("/workers", "POST", payload);
      toast.success(`${payload.name} seedha live hai`, { title: "Worker jud gaya" });
      done();
    } catch (e) {
      if (e.status === 401) handleErr(e);
      else toast.error(e.message, { title: "Worker nahi jud paya" });
      throw e; // form apne andar bhi galti dikhayega
    }
  };

  // Profile edit save
  const saveEdit = async (payload) => {
    const body = { ...payload };
    delete body.consent;
    delete body.website;
    try {
      await adminCall(`/workers/${editing._id}`, "PATCH", body);
      toast.success(`${body.name} ki profile update ho gayi`, { title: "Profile badli" });
      setEditing(null);
      done();
    } catch (e) {
      if (e.status === 401) handleErr(e);
      else toast.error(e.message, { title: "Update nahi hua" });
      throw e; // form apne andar bhi galti dikhayega
    }
  };

  const primary = [
    { key: "dash", label: "Overview", icon: "grid" },
    { key: "workers", label: "Workers", icon: "users", badge: stats?.workers?.pending },
    { key: "help", label: "Help", icon: "inbox", badge: stats?.reportsOpen },
  ];
  const more = [
    ...(isSuper
      ? [
          { key: "cats", label: "Categories", icon: "layers" },
          { key: "banners", label: "Banners", icon: "megaphone" },
        ]
      : []),
    { key: "qr", label: "QR aur posters", icon: "qr" },
    ...(isSuper ? [{ key: "backup", label: "Backup / Export", icon: "download" }] : []),
  ];
  const all = [...primary, ...more];
  const moreActive = more.some((n) => n.key === view);
  const roleText = isSuper ? "Super Admin" : "Town Admin";
  const [title, subtitle] = TITLES[view];
  const filteredView = !!(dq || cat);

  return (
    <div className="adm">
      <div className="layout">
        {/* Laptop par: sidebar */}
        <aside className="side">
          <div className="brandrow"><span className="mark">K</span><div><b>Kaam Wale 96</b><small>Admin</small></div></div>

          <button className="cta-add" onClick={() => setAddOpen(true)}>
            <Icon name="plus" size={18} /> Naya worker
          </button>

          <nav>
            {all.map((n) => (
              <button key={n.key} className={`nav-item ${view === n.key ? "on" : ""}`} onClick={() => go(n.key)}>
                <Icon name={n.icon} />
                <span>{n.label === "Help" ? "Help inbox" : n.label}</span>
                {n.badge > 0 && <em className="nav-badge">{n.badge}</em>}
              </button>
            ))}
          </nav>

          <div className="side-foot">
            <a className="nav-item" href="/" target="_blank" rel="noopener noreferrer">
              <Icon name="external" /> <span>Site dekho</span>
            </a>
            <div className="who">
              <span>{roleText}</span>
              <button className="rbtn" onClick={onLogout}><Icon name="logout" size={15} /> Logout</button>
            </div>
          </div>
        </aside>

        <div className="content">
          {/* Phone par: upar ka header */}
          <header className="topbar">
            <span className="mark">K</span>
            <b>{title}</b>
            <button className="top-add" onClick={() => setAddOpen(true)}>
              <Icon name="plus" size={18} /> Naya
            </button>
          </header>

          <main className="main">
            <div className="page-head">
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>

            {view === "dash" && <StatsPanel stats={stats} onRefresh={refreshStats} onGo={go} />}
            {view === "help" && <HelpInbox onError={handleErr} onChange={refreshStats} />}
            {view === "cats" && isSuper && <CategoryManager onError={handleErr} />}
            {view === "banners" && isSuper && <BannerManager onError={handleErr} />}
            {view === "qr" && <QrManager onError={handleErr} />}
            {view === "backup" && isSuper && <BackupPanel onError={handleErr} />}

            {view === "workers" && (
              <>
                <div className="toolbar">
                  <div className="tabs">
                    {STATUS_TABS.map(([k, label]) => (
                      <button key={k} className={`tab ${status === k ? "on" : ""}`} onClick={() => changeStatus(k)}>{label}</button>
                    ))}
                  </div>
                  <label className="searchbox">
                    <Icon name="search" size={16} />
                    <input placeholder="Naam, mobile ya ID" value={q} onChange={(e) => setQ(e.target.value)} />
                  </label>
                </div>

                {counts && counts.categories.length > 0 && (
                  <div className="catbar">
                    <button className={`gc ${cat === "" ? "on" : ""}`} onClick={() => changeCat("")}>
                      Sab <em>{counts.total}</em>
                    </button>
                    {counts.categories.map((c) => (
                      <button key={c.slug} className={`gc ${cat === c.slug ? "on" : ""}`} onClick={() => changeCat(c.slug)}>
                        {c.icon} {c.name_hi} <em>{c.n}</em>
                      </button>
                    ))}
                  </div>
                )}

                {list && meta.total > 0 && <p className="resline">{meta.total} workers</p>}

                {!list && (
                  <div className="wlist" aria-hidden="true">
                    {[0, 1, 2].map((i) => <div key={i} className="wr skelrow" />)}
                  </div>
                )}
                {list && list.length === 0 && (
                  <div className="empty">{filteredView ? "Is khoj me koi nahi mila." : EMPTY_TEXT[status]}</div>
                )}

                {list && list.length > 0 && (
                  <div className="wlist">
                    {list.map((x) => {
                      const open = openId === x._id;
                      return (
                        <article key={x._id} className={`wr ${open ? "open" : ""}`}>
                          <div className="wr-line">
                            <button className="wr-head" onClick={() => setOpenId(open ? null : x._id)} aria-expanded={open}>
                              {x.photo?.url ? (
                                <img className="wr-av" src={thumb(x.photo.url, 200)} alt="" width="44" height="44" />
                              ) : (
                                <span className="wr-av">{x.name?.trim()?.[0] || "?"}</span>
                              )}
                              <span className="wr-id">
                                <span className="wr-name">
                                  {x.name}
                                  {x.isVerified && <span className="vtick" title="Verified"><Icon name="check" size={13} /></span>}
                                </span>
                                <span className="wr-sub">{x.phone}</span>
                              </span>
                            </button>

                            <div className="wr-cat">
                              <span>{x.categories.map((c) => c.name_hi).join(", ")}</span>
                              <span className="wr-sub">{x.areaId?.name || "Area nahi"}</span>
                            </div>

                            <span className={`pill ${x.status}`}>{STATUS_LABEL[x.status]}</span>

                            <div className="wr-actions">
                              {x.status === "pending" && (
                                <>
                                  <a className="rbtn" href={telLink(x.phone)}>Call</a>
                                  <button className="rbtn primary" onClick={() => act(x, "approve", ["success", "Approve ho gaya", `${x.name} ab site par live hai`])}>Approve</button>
                                  <button className="rbtn danger" onClick={() => act(x, "reject", ["danger", "Reject ho gaya", `${x.name} ki request reject kar di`])}>Reject</button>
                                </>
                              )}
                              {x.status === "approved" && (
                                <>
                                  <button className="rbtn" onClick={() => setEditing(x)}>Edit</button>
                                  <button
                                    className="rbtn"
                                    onClick={() =>
                                      patch(
                                        x,
                                        { isVerified: !x.isVerified },
                                        x.isVerified
                                          ? ["info", "Verified hata diya", x.name]
                                          : ["success", "Verified", `${x.name} par Verified tick lag gaya`]
                                      )
                                    }
                                  >
                                    {x.isVerified ? "Unverify" : "Verify"}
                                  </button>
                                  <button className="rbtn" onClick={() => remove(x)}>Remove</button>
                                  <button className="rbtn danger" onClick={() => ban(x)}>Ban</button>
                                </>
                              )}
                              {x.status === "banned" && (
                                <button className="rbtn primary" onClick={() => act(x, "approve", ["success", "Unban ho gaya", `${x.name} wapas live hai`])}>Unban</button>
                              )}
                              {x.status === "removed" && (
                                <>
                                  <button className="rbtn primary" onClick={() => act(x, "approve", ["success", "Wapas live", `${x.name} wapas site par aa gaya`])}>Restore</button>
                                  <button className="rbtn danger" onClick={() => del(x)}>Delete</button>
                                </>
                              )}
                              {x.status === "rejected" && (
                                <>
                                  <button className="rbtn primary" onClick={() => act(x, "approve", ["success", "Approve ho gaya", `${x.name} ab site par live hai`])}>Approve</button>
                                  <button className="rbtn danger" onClick={() => del(x)}>Delete</button>
                                </>
                              )}
                            </div>
                          </div>

                          {open && (
                            <div className="wr-detail">
                              <PhotoPicker
                                admin
                                hint=""
                                value={x.photo}
                                onChange={(p) =>
                                  patch(
                                    x,
                                    { photo: p },
                                    p ? ["success", "Photo badal gayi", x.name] : ["info", "Photo hata di", x.name]
                                  )
                                }
                              />
                              <dl className="kv">
                                <div><dt>Headline</dt><dd>{x.headline || "-"}</dd></div>
                                <div><dt>Rate</dt><dd>{rateText(x.rate) || "-"}</dd></div>
                                <div><dt>Experience</dt><dd>{x.experience ? `${x.experience} saal` : "-"}</dd></div>
                                <div><dt>Source</dt><dd>{x.source}</dd></div>
                                <div><dt>Joda gaya</dt><dd>{new Date(x.createdAt).toLocaleDateString("en-IN")}</dd></div>
                                <div><dt>ID</dt><dd><code className="idcode">{x._id}</code></dd></div>
                              </dl>
                              {x.banReason && <p className="err">Ban ki wajah: {x.banReason}</p>}
                              <div>
                                <button className="rbtn primary" onClick={() => setEditing(x)}>Profile edit karo</button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                {meta.pages > 1 && (
                  <div className="pager">
                    <button className="rbtn" disabled={page <= 1} onClick={() => goPage(page - 1)}>← Pichla</button>
                    <span>{page} / {meta.pages}</span>
                    <button className="rbtn" disabled={page >= meta.pages} onClick={() => goPage(page + 1)}>Agla →</button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Phone par: neeche ka navigation */}
      <nav className="bnav" aria-label="Main menu">
        {primary.map((n) => (
          <button key={n.key} className={`bn-item ${view === n.key ? "on" : ""}`} onClick={() => go(n.key)}>
            <Icon name={n.icon} size={22} />
            <span>{n.label}</span>
            {n.badge > 0 && <em className="bn-badge">{n.badge}</em>}
          </button>
        ))}
        <button className={`bn-item ${moreActive ? "on" : ""}`} onClick={() => setMoreOpen(true)}>
          <Icon name="menu" size={22} />
          <span>Aur</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-wrap">
          <div className="overlay" onClick={() => setMoreOpen(false)} />
          <div className="sheet" role="dialog" aria-label="Aur options">
            <div className="grab" />
            {more.map((n) => (
              <button key={n.key} className={`nav-item ${view === n.key ? "on" : ""}`} onClick={() => go(n.key)}>
                <Icon name={n.icon} /> <span>{n.label}</span>
              </button>
            ))}
            <a className="nav-item" href="/" target="_blank" rel="noopener noreferrer">
              <Icon name="external" /> <span>Site dekho</span>
            </a>
            <button className="nav-item danger-t" onClick={onLogout}>
              <Icon name="logout" /> <span>Logout ({roleText})</span>
            </button>
          </div>
        </div>
      )}

      {addOpen && (
        <div className="drawer-wrap">
          <div className="overlay" onClick={() => setAddOpen(false)} />
          <aside className="drawer" role="dialog" aria-label="Naya worker">
            <div className="drawer-head">
              <h2>Naya worker jodo</h2>
              <button className="icon-btn" onClick={() => setAddOpen(false)} aria-label="Band karo"><Icon name="x" size={20} /></button>
            </div>
            <p className="hint">
              Ye worker seedha live hota hai (aap khud verify kar rahe ho). Ye panel khula rahega, to agla worker turant jod sakte ho.
            </p>
            <WorkerForm onSubmit={addWorker} needConsent={false} admin />
          </aside>
        </div>
      )}

      {editing && (
        <div className="drawer-wrap">
          <div className="overlay" onClick={() => setEditing(null)} />
          <aside className="drawer" role="dialog" aria-label="Profile edit">
            <div className="drawer-head">
              <h2>Profile edit: {editing.name}</h2>
              <button className="icon-btn" onClick={() => setEditing(null)} aria-label="Band karo"><Icon name="x" size={20} /></button>
            </div>
            <p className="hint">Save karte hi site par badlav dikhne lagta hai (agar worker live hai).</p>
            <WorkerForm
              key={editing._id}
              initial={editing}
              onSubmit={saveEdit}
              needConsent={false}
              admin
              submitLabel="Save karo"
            />
          </aside>
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const [loggedIn, setLoggedIn] = useState(!!localStorage.getItem("adminToken"));
  const logout = useCallback(() => {
    localStorage.removeItem("adminToken");
    setLoggedIn(false);
  }, []);

  return loggedIn ? <Dashboard onLogout={logout} /> : <Login onLogin={() => setLoggedIn(true)} />;
}