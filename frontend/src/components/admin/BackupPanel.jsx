import { useState } from "react";
import { downloadAuth } from "../../utils/download";
import { useToast } from "../Toasts";

const KEY = "lastBackupAt";
const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

const ITEMS = [
  {
    id: "xlsx",
    title: "Excel (.xlsx)",
    desc: "Saari sheets ek file me: workers, categories, areas, QR, banners, shikayatein. Padhne aur dekhne ke liye.",
    file: () => `kaamwale96-data-${today()}.xlsx`,
    keep: true,
  },
  {
    id: "csv",
    title: "CSV (sirf workers)",
    desc: "Workers ki list, Excel ya Google Sheets me kholne ke liye.",
    file: () => `kaamwale96-workers-${today()}.csv`,
  },
  {
    id: "json",
    title: "JSON backup",
    desc: "Database wapas laane ke liye. Naye server ya naye database par data le jaana ho to yahi chahiye.",
    file: () => `kaamwale96-backup-${today()}.json`,
    keep: true,
  },
];

function agoText(ts) {
  if (!ts) return { text: "Abhi tak koi backup nahi liya", warn: true };
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return { text: "Aakhri backup: aaj", warn: false };
  return { text: `Aakhri backup: ${days} din pehle`, warn: days > 30 };
}

export default function BackupPanel({ onError }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const [last, setLast] = useState(() => {
    try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
  });

  const run = async (it) => {
    setBusy(it.id);
    try {
      await downloadAuth(`/export/${it.id}`, it.file());
      toast.success("File download ho gayi, kisi surakshit jagah rakh lo", { title: it.title });
      if (it.keep) {
        const now = Date.now();
        try { localStorage.setItem(KEY, String(now)); } catch { /* ignore */ }
        setLast(now);
      }
    } catch (e) {
      onError(e);
    } finally {
      setBusy("");
    }
  };

  const ago = agoText(last);

  return (
    <>
      <p className={ago.warn ? "warn" : "hint"}>{ago.text}{ago.warn ? ". Mahine me ek baar zaroor lo." : ""}</p>

      <div className="bk-grid">
        {ITEMS.map((it) => (
          <div className="bk-card" key={it.id}>
            <h3>{it.title}</h3>
            <p>{it.desc}</p>
            <button className="btn" onClick={() => run(it)} disabled={!!busy}>
              {busy === it.id ? "Ban rahi hai..." : "Download"}
            </button>
          </div>
        ))}
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="sub">Dhyan rakho</h2>
        <p className="hint">
          Is file me workers ke mobile number hain. Ise surakshit rakho, kisi ko mat bhejo, aur kaam ho jaye to hata do.
          Photos Cloudinary me hi rehti hain, file me sirf unka link hota hai. Admin ke email aur password kisi file me nahi jate.
          Pichhle 180 din se purani visit aur click ki ginti apne aap hat jati hai, wo file me nahi aati.
        </p>
        <p className="hint">JSON file se data wapas laane ke liye computer par <code>node restoreBackup.js file.json --dry</code> chalate hain, phir bina <code>--dry</code> ke.</p>
      </div>
    </>
  );
}