import { api } from "../api";

const KEY = (p) => `kw:${p}`;

// Pichhli baar ka jawab turant dikhao, aur saath me naya mangwa kar badal do
export function swr(path, onData, onError) {
  let shown = false;
  try {
    const raw = sessionStorage.getItem(KEY(path));
    if (raw) {
      onData(JSON.parse(raw).d);
      shown = true;
    }
  } catch { /* ignore */ }

  return api(path)
    .then((d) => {
      try { sessionStorage.setItem(KEY(path), JSON.stringify({ d })); } catch { /* ignore */ }
      onData(d);
    })
    .catch((e) => {
      if (!shown && onError) onError(e);
    });
}