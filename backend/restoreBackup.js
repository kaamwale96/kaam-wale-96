import mongoose from "mongoose";
import dotenv from "dotenv";
import fs from "fs";
import Town from "./models/Town.js";
import Area from "./models/Area.js";
import Category from "./models/Category.js";
import Worker from "./models/Worker.js";
import Source from "./models/Source.js";
import Banner from "./models/Banner.js";
import Report from "./models/Report.js";

dotenv.config();

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.log("Use: node restoreBackup.js backup.json [--dry]");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(file, "utf8"));
const oid = (v) => new mongoose.Types.ObjectId(v);
const DATE_KEYS = ["createdAt", "updatedAt", "featuredUntil", "bannedAt", "removedAt", "startsAt", "endsAt"];

const revive = (d, idKeys = [], idArrays = []) => {
  const o = { ...d, _id: oid(d._id) };
  for (const k of idKeys) if (o[k]) o[k] = oid(o[k]);
  for (const k of idArrays) o[k] = (o[k] || []).map(oid);
  for (const k of DATE_KEYS) if (o[k]) o[k] = new Date(o[k]);
  return o;
};

const plan = [
  ["towns", Town, (d) => revive(d)],
  ["areas", Area, (d) => revive(d, ["townId"])],
  ["categories", Category, (d) => revive(d)],
  ["workers", Worker, (d) => revive(d, ["townId", "areaId"], ["categories"])],
  ["sources", Source, (d) => revive(d)],
  ["banners", Banner, (d) => revive(d)],
  ["reports", Report, (d) => revive(d, ["workerId"])],
];

await mongoose.connect(process.env.MONGO_URI);

for (const [key, Model, prep] of plan) {
  const docs = (data[key] || []).map(prep);
  if (dry) {
    console.log(`${key}: ${docs.length} milenge (dry run, kuch save nahi hua)`);
    continue;
  }
  if (!docs.length) {
    console.log(`${key}: 0`);
    continue;
  }
  try {
    const r = await Model.collection.insertMany(docs, { ordered: false });
    console.log(`${key}: ${r.insertedCount} jude`);
  } catch (e) {
    const done = e.result?.insertedCount ?? 0;
    console.log(`${key}: ${done} jude, ${docs.length - done} pehle se the ya skip hue`);
    if (!e.writeErrors && e.code !== 11000) console.log("  error:", e.message);
  }
}

console.log("Poora. Admin login ke liye: node createAdmin.js email password \"Naam\"");
await mongoose.disconnect();