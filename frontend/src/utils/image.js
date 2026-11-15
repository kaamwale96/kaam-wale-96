// Photo ko 800px aur ~300KB tak chhota karo (backend 400KB se badi photo mana karta hai)
export async function compressImage(file, maxSide = 800, maxBytes = 300 * 1024) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d").drawImage(bmp, 0, 0, w, h);

  let q = 0.85;
  let blob;
  do {
    blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    q -= 0.1;
  } while (blob && blob.size > maxBytes && q > 0.3);

  if (!blob || blob.size > 400 * 1024) throw new Error("too big");
  return blob;
}