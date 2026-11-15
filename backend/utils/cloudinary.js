import crypto from "crypto";

const cfg = () => ({
  cloud: process.env.CLOUDINARY_CLOUD_NAME,
  key: process.env.CLOUDINARY_API_KEY,
  secret: process.env.CLOUDINARY_API_SECRET,
});

export const cloudinaryReady = () => {
  const c = cfg();
  return !!(c.cloud && c.key && c.secret);
};

const sign = (params, secret) =>
  crypto
    .createHash("sha1")
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&") + secret
    )
    .digest("hex");

// Browser ko upload ki izazat (signature) deta hai. Secret kabhi bahar nahi jata.
// export function signUpload(folder) {
//   const { cloud, key, secret } = cfg();
//   const timestamp = Math.floor(Date.now() / 1000);
//   const allowed_formats = "jpg,jpeg,png,webp";
//   const signature = sign({ allowed_formats, folder, timestamp }, secret);
//   return { cloudName: cloud, apiKey: key, timestamp, folder, allowed_formats, signature };
// }




// File ke asli bytes dekhkar pehchano ki image hai ya nahi (naam ya type par bharosa nahi)
export function isImageBuffer(b) {
  if (!b || b.length < 12) return false;
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
  return jpg || png || webp;
}

// Backend se Cloudinary par upload (secret sirf yahin use hota hai)
export async function uploadImage(buffer, mimetype, folder) {
  const { cloud, key, secret } = cfg();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sign({ folder, timestamp }, secret);

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimetype }), "photo");
  form.append("api_key", key);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  let r;
  try {
    r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form });
  } catch (e) {
    const x = new Error(`network: ${e.cause?.code || e.message}`);
    x.cloudinary = true;
    throw x;
  }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    const x = new Error(d.error?.message || `Cloudinary ${r.status}`);
    x.cloudinary = true;
    throw x;
  }
  const d = await r.json();
  return { url: d.secure_url, publicId: d.public_id };
}







// Sirf apne Cloudinary account ki image ka link hi DB me jayega
export function cleanImage(img, folder) {
  if (!img || typeof img.url !== "string" || typeof img.publicId !== "string") return undefined;
  const { cloud } = cfg();
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!cloud || img.url.length > 300) return undefined;
  if (!img.url.startsWith(prefix) || !img.publicId.startsWith(`${folder}/`)) return undefined;
  return { url: img.url, publicId: img.publicId };
}

// Delete ya photo badalne par purani photo Cloudinary se hatao (fail ho to chalta hai)
export async function destroyImage(publicId) {
  if (!cloudinaryReady() || !publicId) return;
  const { cloud, key, secret } = cfg();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sign({ public_id: publicId, timestamp }, secret);
  const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: key, signature });
  try {
    await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/destroy`, { method: "POST", body });
  } catch {
    /* ignore */
  }
}