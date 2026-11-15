import dotenv from "dotenv";
dotenv.config();
import { cloudinaryReady, uploadImage, destroyImage } from "./utils/cloudinary.js";

const c = process.env.CLOUDINARY_CLOUD_NAME || "";
const k = process.env.CLOUDINARY_API_KEY || "";
const s = process.env.CLOUDINARY_API_SECRET || "";

// values nahi dikhate, sirf lambai aur galat cheezein
const info = (n, v) =>
  console.log(n.padEnd(11), v ? `${v.length} akshar` : "KHALI", /^\s|\s$|["']/.test(v) ? "<-- space ya quote hai, hatao" : "");
info("cloud name", c);
info("api key", k);
info("api secret", s);
console.log("ready      ", cloudinaryReady());

try {
  const auth = Buffer.from(`${k}:${s}`).toString("base64");
  const r = await fetch(`https://api.cloudinary.com/v1_1/${c}/ping`, { headers: { Authorization: `Basic ${auth}` } });
  console.log("ping       ", r.status, (await r.text()).slice(0, 150));
} catch (e) {
  console.log("ping fail  ", e.cause?.code || e.message);
}

try {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
  const up = await uploadImage(png, "image/png", "workers");
  console.log("upload     OK", up.url);
  await destroyImage(up.publicId);
  console.log("test photo hata di");
} catch (e) {
  console.log("upload     FAIL:", e.message);
}