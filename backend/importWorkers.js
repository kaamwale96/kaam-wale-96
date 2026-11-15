import mongoose from "mongoose";
import dotenv from "dotenv";
import fs from "fs";
import Town from "./models/Town.js";
import Area from "./models/Area.js";
import Category from "./models/Category.js";
import Worker from "./models/Worker.js";
import { PHONE_RE, escapeRe, parseRate } from "./utils/validators.js";

dotenv.config();

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const file = args.find((a) => !a.startsWith("--")) || "workers.json";

const cleanPhone = (p) => {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
};

const rows = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(rows)) throw new Error("File me [ {...}, {...} ] jaisa array hona chahiye");

await mongoose.connect(process.env.MONGO_URI);

const town = await Town.findOne({ slug: process.env.DEFAULT_TOWN || "karwi" });
if (!town) throw new Error("Town nahi mila. Pehle node seed.js chalao.");

const cats = await Category.find().select("slug");
const catId = Object.fromEntries(cats.map((c) => [c.slug, c._id]));
const areaCache = new Map();

async function getArea(name) {
  const n = String(name || "").trim().replace(/\s+/g, " ");
  if (!n) return { id: undefined };
  const key = n.toLowerCase();
  if (areaCache.has(key)) return areaCache.get(key);

  let a = await Area.findOne({ townId: town._id, name: new RegExp(`^${escapeRe(n)}$`, "i") });
  let isNew = false;
  if (!a) {
    isNew = true;
    if (!dry) a = await Area.create({ name: n, townId: town._id });
  }
  const res = { id: a?._id, isNew, name: n };
  areaCache.set(key, res);
  return res;
}

const seen = new Set();
const report = { ok: [], skipped: [] };
const newAreas = new Set();

for (const [i, r] of rows.entries()) {
  const label = `#${i + 1} ${r.name || "(naam nahi)"}`;
  const skip = (why) => report.skipped.push(`${label}: ${why}`);

  const name = String(r.name || "").trim().slice(0, 60);
  const phone = cleanPhone(r.phone);
  if (!name) { skip("naam nahi hai"); continue; }
  if (!PHONE_RE.test(phone)) { skip(`mobile number sahi nahi (${r.phone})`); continue; }
  if (seen.has(phone)) { skip("ye number file me dobara aaya"); continue; }
  seen.add(phone);

  const slugs = [...new Set((r.categories || []).map((c) => String(c).toLowerCase().trim()))];
  const unknown = slugs.filter((s) => !catId[s]);
  if (slugs.length === 0 || slugs.length > 5) { skip("1 se 5 kaam chahiye"); continue; }
  if (unknown.length) { skip(`ye category nahi mili: ${unknown.join(", ")}. Pehle admin panel me jodo`); continue; }

  let rate;
  if (r.rate) {
    rate = parseRate(r.rate);
    if (!rate) { skip("rate sahi nahi (amount aur unit dekho)"); continue; }
  }
  const exp = r.experience == null || r.experience === "" ? undefined : Number(r.experience);
  if (exp !== undefined && !(exp >= 0 && exp <= 60)) { skip("experience 0 se 60 ke beech ho"); continue; }

  if (await Worker.exists({ phone })) { skip("ye number DB me pehle se hai"); continue; }

  const area = await getArea(r.area);
  if (area.isNew) newAreas.add(area.name);

  if (dry) { report.ok.push(label); continue; }

  try {
    await Worker.create({
      name,
      phone,
      headline: String(r.headline || "").trim().slice(0, 80),
      categories: slugs.map((s) => catId[s]),
      townId: town._id,
      areaId: area.id,
      experience: exp,
      rate,
      isVerified: r.verified === true,
      status: ["approved", "pending"].includes(r.status) ? r.status : "approved",
      source: "manual",
      consent: true, // worker se manzoori aapke paas honi chahiye
    });
    report.ok.push(label);
  } catch (e) {
    skip(e.code === 11000 ? "ye number pehle se hai" : e.message);
  }
}

console.log(dry ? "\n=== DRY RUN (kuch save nahi hua) ===" : "\n=== IMPORT POORA ===");
console.log(`Ho jayenge / ho gaye: ${report.ok.length}`);
console.log(`Skip hue: ${report.skipped.length}`);
if (newAreas.size) console.log(`Naye area ${dry ? "banenge" : "bane"}: ${[...newAreas].join(", ")}`);
report.skipped.forEach((s) => console.log("  - " + s));
if (dry) console.log("\nSab theek lage to bina --dry ke chalao: node importWorkers.js");

await mongoose.disconnect();