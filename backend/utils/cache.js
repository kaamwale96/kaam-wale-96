// Chhota memory cache (sirf isi server ke andar). TTL khatam hote hi apne aap naya data aata hai.
const store = new Map();

export function memo(key, ttlMs, fn) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.exp > now) return hit.p;

  const p = Promise.resolve()
    .then(fn)
    .catch((e) => {
      store.delete(key); // galti ko yaad mat rakho
      throw e;
    });
  store.set(key, { p, exp: now + ttlMs });

  if (store.size > 500) {
    for (const [k, v] of store) if (v.exp <= now) store.delete(k);
    if (store.size > 500) store.clear(); // koi bhi bahut saari alag-alag keys bhej kar memory na bharwa sake
  }
  return p;
}

export const clearMemo = () => store.clear();