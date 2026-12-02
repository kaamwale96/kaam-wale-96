import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import multer from "multer";
import Admin from "../models/Admin.js";
import Worker from "../models/Worker.js";
import Category from "../models/Category.js";
import Town from "../models/Town.js";
import Area from "../models/Area.js";
import Source from "../models/Source.js";
import Visit from "../models/Visit.js";
import Event from "../models/Event.js";
import Report from "../models/Report.js";
import Banner from "../models/Banner.js";
import adminAuth from "../middleware/adminAuth.js";
import requireRole from "../middleware/requireRole.js";
import { PHONE_RE, RATE_UNITS, SLUG_RE, escapeRe, parseRate, cleanLink } from "../utils/validators.js";
import { cleanImage, cloudinaryReady, destroyImage, isImageBuffer, uploadImage } from "../utils/cloudinary.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { msg: "Bahut koshish ho gayi, 15 minute baad try karein" },
});

router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  const admin = await Admin.findOne({ email: String(email || "").toLowerCase() });
  const ok = admin && (await bcrypt.compare(String(password || ""), admin.passwordHash));
  if (!ok) return res.status(401).json({ msg: "Email ya password galat hai" });

  const token = jwt.sign(
    { id: admin._id, role: admin.role, townId: admin.townId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
  res.json({ token, name: admin.name, role: admin.role });
});

// Neeche ke sab routes login ke peeche
router.use(adminAuth);

// townAdmin sirf apne town ke workers dekh/badal sakta hai
const scope = (req) => (req.admin.role === "townAdmin" ? { townId: req.admin.townId } : {});
const STATUSES = ["pending", "approved", "rejected", "banned", "removed"];

// Halka check: naye pending worker ya shikayat aaye? (admin panel har 45 sec me poochhta hai)
router.get("/pulse", async (req, res) => {
  const [pending, reports] = await Promise.all([
    Worker.countDocuments({ ...scope(req), status: "pending" }),
    Report.countDocuments({ status: "open" }),
  ]);
  res.json({ pending, reports });
});

/* ---------- Photo upload (admin: daily cap nahi, login zaroori) ---------- */

const adminUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024, files: 1 } });

router.post("/upload", adminUpload.single("photo"), async (req, res) => {
  if (!cloudinaryReady()) return res.status(503).json({ msg: "Photo upload abhi band hai" });
  if (!req.file || !isImageBuffer(req.file.buffer)) {
    return res.status(400).json({ msg: "Sirf JPG, PNG ya WEBP photo chalegi" });
  }
  const folder = req.query.folder === "banners" ? "banners" : "workers";
  res.json(await uploadImage(req.file.buffer, req.file.mimetype, folder));
});

/* ---------- Workers ---------- */

router.get("/workers", async (req, res) => {
  const filter = { ...scope(req) };
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;

    const q = String(req.query.q || "").trim().slice(0, 40);
  if (q) {
    const or = [{ name: new RegExp(escapeRe(q), "i") }, { phone: q }];
    if (/^[a-f0-9]{24}$/i.test(q)) or.push({ _id: q });
    filter.$or = or;
  }
  
  const list = await Worker.find(filter)
    .populate("categories", "name_hi slug")
    .populate("areaId", "name")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json(list);
});

// Admin khud worker jode (pehle 50-100 ke liye) -> seedha approved
router.post("/workers", async (req, res) => {
  const { name, phone, headline, categories, areaId, experience, rate, photo } = req.body;
  if (!name || !PHONE_RE.test(String(phone))) {
    return res.status(400).json({ msg: "Naam aur sahi mobile number zaroori hai" });
  }

  const town = await Town.findOne({ slug: process.env.DEFAULT_TOWN });
  const cats = await Category.find({ slug: { $in: (categories || []).map(String) } }).select("_id");
  if (cats.length === 0) return res.status(400).json({ msg: "Kam se kam ek kaam chunein" });

  try {
    const w = await Worker.create({
      name: String(name).trim().slice(0, 60),
      phone: String(phone),
      headline: String(headline || "").trim().slice(0, 80),
      photo: cleanImage(photo, "workers"),
      categories: cats.map((c) => c._id),
      townId: town._id,
      areaId: mongoose.isValidObjectId(areaId) ? areaId : undefined,
      experience: Number(experience) || undefined,
      rate: parseRate(rate),
      consent: true, // worker se aapke saamne manzoori li hai
      status: "approved",
      source: "manual",
    });
    res.json(w);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ msg: "Ye number pehle se juda hai" });
    throw e;
  }
});

const cleanPhone = (p) => {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
};

// Profile edit (naam, number, kaam, area, rate, photo...). photo: null = photo hatao
router.patch("/workers/:id", async (req, res) => {
  const w = await Worker.findOne({ _id: req.params.id, ...scope(req) });
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });

  const b = req.body;

  if ("name" in b) {
    const name = String(b.name || "").trim().slice(0, 60);
    if (!name) return res.status(400).json({ msg: "Naam khali nahi ho sakta" });
    w.name = name;
  }
  if ("phone" in b) {
    const phone = cleanPhone(b.phone);
    if (!PHONE_RE.test(phone)) return res.status(400).json({ msg: "Sahi 10 digit mobile number likho" });
    w.phone = phone;
  }
  if ("headline" in b) w.headline = String(b.headline || "").trim().slice(0, 80);
  if ("experience" in b) {
    const e = b.experience === null || b.experience === "" ? undefined : Number(b.experience);
    if (e !== undefined && !(e >= 0 && e <= 60)) {
      return res.status(400).json({ msg: "Experience 0 se 60 saal ke beech likho" });
    }
    w.experience = e;
  }
  for (const k of ["isVerified", "isAvailable", "isFeatured", "featuredUntil"]) {
    if (k in b) w[k] = b[k];
  }
  if ("areaId" in b) w.areaId = mongoose.isValidObjectId(b.areaId) ? b.areaId : undefined;
  if ("rate" in b) w.rate = parseRate(b.rate);

  if (Array.isArray(b.categories)) {
    const cats = await Category.find({ slug: { $in: b.categories.map(String) } }).select("_id");
    if (cats.length === 0) return res.status(400).json({ msg: "Kam se kam ek kaam chunein" });
    w.categories = cats.map((c) => c._id);
  }

  let oldPhoto;
  if ("photo" in b) {
    oldPhoto = w.photo?.publicId;
    if (b.photo === null) {
      w.photo = undefined;
    } else {
      const np = cleanImage(b.photo, "workers");
      if (!np) return res.status(400).json({ msg: "Photo sahi nahi hai" });
      w.photo = np;
    }
  }

  try {
    await w.save();
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ msg: "Ye number kisi aur worker ka hai" });
    throw e;
  }
  if (oldPhoto && oldPhoto !== w.photo?.publicId) destroyImage(oldPhoto); // purani photo Cloudinary se hatao
  res.json(w);
});

const setStatus = (extra) => async (req, res) => {
  const w = await Worker.findOneAndUpdate({ _id: req.params.id, ...scope(req) }, extra(req), {
    returnDocument: "after",
  });
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  res.json(w);
};

// Approve (pending, banned ya removed ko approved kar deta hai = unban/wapas laana bhi yahi hai)
router.post(
  "/workers/:id/approve",
  setStatus(() => ({
    $set: { status: "approved" },
    $unset: { banReason: 1, bannedAt: 1, removedAt: 1 },
  }))
);

router.post("/workers/:id/reject", setStatus(() => ({ $set: { status: "rejected" } })));

// Remove = worker ne khud kaha "mera number hatao". Ban se alag hai, wapas laa sakte ho.
router.post(
  "/workers/:id/remove",
  setStatus(() => ({ $set: { status: "removed", removedAt: new Date() } }))
);

// Ban (wajah likhna zaroori)
router.post("/workers/:id/ban", async (req, res) => {
  const reason = String(req.body.reason || "").trim().slice(0, 200);
  if (!reason) return res.status(400).json({ msg: "Ban ki wajah likhna zaroori hai" });
  return setStatus(() => ({ $set: { status: "banned", banReason: reason, bannedAt: new Date() } }))(req, res);
});

// Hamesha ke liye delete. Sirf removed ya rejected ka.
// Banned ka delete nahi hota, warna wo naye form se wapas judkar ban todh sakta hai.
router.delete("/workers/:id", async (req, res) => {
  const w = await Worker.findOne({ _id: req.params.id, ...scope(req) });
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  if (!["removed", "rejected"].includes(w.status)) {
    return res.status(400).json({ msg: "Pehle Remove ya Reject karo, phir delete" });
  }
  await Promise.all([
    Worker.deleteOne({ _id: w._id }),
    Report.deleteMany({ workerId: w._id }),
    Event.deleteMany({ workerId: w._id }),
  ]);
  destroyImage(w.photo?.publicId);
  res.json({ ok: true });
});

/* ---------- Help inbox (customer ki shikayat) ---------- */

router.get("/reports", async (req, res) => {
  const filter = { status: req.query.status === "closed" ? "closed" : "open" };
  if (req.admin.role === "townAdmin") {
    filter.workerId = { $in: await Worker.find(scope(req)).distinct("_id") };
  }
  const list = await Report.find(filter)
    .populate("workerId", "name phone status photo")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json(list);
});

router.post("/reports/:id/close", async (req, res) => {
  const r = await Report.findByIdAndUpdate(req.params.id, { status: "closed" }, { returnDocument: "after" });
  if (!r) return res.status(404).json({ msg: "Shikayat nahi mili" });
  res.json(r);
});

/* ---------- Banners: site ke message aur ads (sirf Super Admin) ---------- */

function bannerData(b) {
  const d = {};
  if ("type" in b) {
    if (!["message", "ad"].includes(b.type)) return { error: "Type sahi nahi hai" };
    d.type = b.type;
  }
  if ("title" in b) d.title = String(b.title || "").trim().slice(0, 60);
  if ("text" in b) d.text = String(b.text || "").trim().slice(0, 300);
  if ("placement" in b) {
    if (!["top", "home", "list"].includes(b.placement)) return { error: "Jagah sahi nahi hai" };
    d.placement = b.placement;
  }
  if ("linkUrl" in b) {
    const l = cleanLink(b.linkUrl);
    if (l === null) return { error: "Link https:// ya tel: se shuru hona chahiye" };
    d.linkUrl = l;
  }
  if ("isActive" in b) d.isActive = !!b.isActive;
  if ("order" in b) d.order = Number(b.order) || 0;
  for (const k of ["startsAt", "endsAt"]) {
    if (!(k in b)) continue;
    if (!b[k]) d[k] = null;
    else {
      const dt = new Date(b[k]);
      if (isNaN(dt)) return { error: "Tareekh sahi nahi hai" };
      d[k] = dt;
    }
  }
  if ("image" in b) {
    if (b.image === null) d.image = null;
    else {
      const im = cleanImage(b.image, "banners");
      if (!im) return { error: "Photo sahi nahi hai" };
      d.image = im;
    }
  }
  return { data: d };
}

router.get("/banners", requireRole("superAdmin"), async (req, res) => {
  res.json(await Banner.find().sort({ order: 1, createdAt: -1 }).lean());
});

router.post("/banners", requireRole("superAdmin"), async (req, res) => {
  const { data, error } = bannerData(req.body);
  if (error) return res.status(400).json({ msg: error });
  if (!data.type) return res.status(400).json({ msg: "Type zaroori hai (message ya ad)" });
  if (data.type === "message" && !data.text) return res.status(400).json({ msg: "Message likhna zaroori hai" });
  if (data.type === "ad" && !data.image && !data.text) {
    return res.status(400).json({ msg: "Ad me photo ya text zaroori hai" });
  }
  if (!data.image) delete data.image;
  res.json(await Banner.create(data));
});

router.patch("/banners/:id", requireRole("superAdmin"), async (req, res) => {
  const bn = await Banner.findById(req.params.id);
  if (!bn) return res.status(404).json({ msg: "Banner nahi mila" });

  const { data, error } = bannerData(req.body);
  if (error) return res.status(400).json({ msg: error });

  let oldImg;
  if ("image" in data) {
    oldImg = bn.image?.publicId;
    bn.image = data.image || undefined;
    delete data.image;
  }
  bn.set(data);
  await bn.save();
  if (oldImg && oldImg !== bn.image?.publicId) destroyImage(oldImg);
  res.json(bn);
});

router.delete("/banners/:id", requireRole("superAdmin"), async (req, res) => {
  const bn = await Banner.findById(req.params.id);
  if (!bn) return res.status(404).json({ msg: "Banner nahi mila" });
  await Banner.deleteOne({ _id: bn._id });
  destroyImage(bn.image?.publicId);
  res.json({ ok: true });
});

/* ---------- Categories (create/edit sirf Super Admin) ---------- */

const cleanGroup = (g) =>
  g && /^[a-z0-9-]{2,30}$/.test(g.slug || "") && g.name_hi && g.name_en
    ? { slug: g.slug, name_hi: String(g.name_hi).slice(0, 40), name_en: String(g.name_en).slice(0, 40) }
    : null;

const cleanKeywords = (arr) =>
  Array.isArray(arr)
    ? [...new Set(arr.map((k) => String(k).toLowerCase().trim().slice(0, 30)).filter(Boolean))].slice(0, 15)
    : [];

router.get("/categories", async (req, res) => {
  res.json(await Category.find().sort("order").lean());
});

router.post("/categories", requireRole("superAdmin"), async (req, res) => {
  const { name_hi, name_en, icon, order, defaultRateUnit } = req.body;
  const slug = String(req.body.slug || "").toLowerCase();
  const group = cleanGroup(req.body.group);

  if (!name_hi || !name_en || !/^[a-z0-9-]{2,40}$/.test(slug) || !group) {
    return res.status(400).json({ msg: "Hindi naam, English naam, code (a-z, 0-9, -) aur group zaroori hai" });
  }
  try {
    const c = await Category.create({
      name_hi, name_en, slug, group,
      icon: icon || "🛠️",
      keywords: cleanKeywords(req.body.keywords),
      order: Number(order) || 0,
      defaultRateUnit: RATE_UNITS.includes(defaultRateUnit) ? defaultRateUnit : "per_day",
    });
    res.json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ msg: "Ye code pehle se hai" });
    throw e;
  }
});

// slug badla nahi ja sakta (links, QR aur SEO me use hota hai). Hide karne ke liye isActive: false
router.patch("/categories/:id", requireRole("superAdmin"), async (req, res) => {
  const b = req.body;
  const update = {};
  for (const k of ["name_hi", "name_en", "icon", "order", "isActive"]) if (k in b) update[k] = b[k];
  if ("keywords" in b) update.keywords = cleanKeywords(b.keywords);
  if ("defaultRateUnit" in b && RATE_UNITS.includes(b.defaultRateUnit)) update.defaultRateUnit = b.defaultRateUnit;
  if ("group" in b) {
    const g = cleanGroup(b.group);
    if (!g) return res.status(400).json({ msg: "Group sahi nahi hai" });
    update.group = g;
  }
  const c = await Category.findByIdAndUpdate(req.params.id, update, { returnDocument: "after", runValidators: true });
  if (!c) return res.status(404).json({ msg: "Category nahi mili" });
  res.json(c);
});

/* ---------- Areas (naya mohalla / elaka jodna) ---------- */

router.post("/areas", async (req, res) => {
  const name = String(req.body.name || "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (name.length < 2) return res.status(400).json({ msg: "Elake ka naam likho (kam se kam 2 akshar)" });

  const town =
    req.admin.role === "townAdmin"
      ? await Town.findById(req.admin.townId)
      : await Town.findOne({ slug: process.env.DEFAULT_TOWN });
  if (!town) return res.status(400).json({ msg: "Town nahi mila" });

  // pehle se hai (chhote-bade akshar ka fark nahi) to wahi wapas do
  const existing = await Area.findOne({ townId: town._id, name: new RegExp(`^${escapeRe(name)}$`, "i") });
  if (existing) return res.json(existing);

  try {
    res.json(await Area.create({ name, townId: town._id }));
  } catch (e) {
    if (e.code === 11000) return res.json(await Area.findOne({ townId: town._id, name }));
    throw e;
  }
});

/* ---------- QR sources (dukaan ka type, categories, poster ki line) ---------- */

// Same slug dobara bhejoge to wahi source update ho jayega
router.post("/sources", async (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 60);
  const slug = String(req.body.slug || "").toLowerCase();
  if (!name || !SLUG_RE.test(slug)) {
    return res.status(400).json({ msg: "Naam aur English code (a-z, 0-9, -) zaroori hai" });
  }

  const wanted = Array.isArray(req.body.categories) ? req.body.categories.map(String) : [];
  const valid = await Category.find({ slug: { $in: wanted } }).select("slug");
  const categories = valid.map((c) => c.slug).slice(0, 5);

  const s = await Source.findOneAndUpdate(
    { slug },
    {
      name,
      slug,
      shopType: String(req.body.shopType || "").trim().slice(0, 40),
      posterLine: String(req.body.posterLine || "").trim().slice(0, 80),
      categories,
    },
    { upsert: true, returnDocument: "after" }
  );
  res.json(s);
});

router.get("/sources", async (req, res) => {
  const [sources, visits, events] = await Promise.all([
    Source.find().sort({ createdAt: -1 }).lean(),
    Visit.aggregate([{ $match: { src: { $ne: null } } }, { $group: { _id: "$src", scans: { $sum: 1 } } }]),
    Event.aggregate([
      { $match: { src: { $ne: null } } },
      { $group: { _id: { src: "$src", type: "$type" }, n: { $sum: 1 } } },
    ]),
  ]);

  const scans = Object.fromEntries(visits.map((v) => [v._id, v.scans]));
  const ev = {};
  for (const e of events) (ev[e._id.src] ||= {})[e._id.type] = e.n;

  res.json(
    sources.map((s) => ({
      ...s,
      scans: scans[s.slug] || 0,
      calls: ev[s.slug]?.call || 0,
      whatsapp: ev[s.slug]?.whatsapp || 0,
    }))
  );
});

/* ---------- Stats (dashboard ke chhote numbers) ---------- */

const IST_MS = 5.5 * 60 * 60 * 1000;

async function periodStats(since) {
  const range = { createdAt: { $gte: since } };
  const [visits, unique, scans, calls, whatsapp] = await Promise.all([
    Visit.countDocuments(range),
    Visit.aggregate([{ $match: range }, { $group: { _id: "$vid" } }, { $count: "n" }]),
    Visit.countDocuments({ ...range, src: { $ne: null } }),
    Event.countDocuments({ ...range, type: "call" }),
    Event.countDocuments({ ...range, type: "whatsapp" }),
  ]);
  return { visits, unique: unique[0]?.n || 0, scans, calls, whatsapp };
}

router.get("/stats", async (req, res) => {
  const sc = scope(req);
  const count = (extra) => Worker.countDocuments({ ...sc, ...extra });

  const [pending, approved, banned, removed, rejected, verified, reportsOpen] = await Promise.all([
    count({ status: "pending" }),
    count({ status: "approved" }),
    count({ status: "banned" }),
    count({ status: "removed" }),
    count({ status: "rejected" }),
    count({ status: "approved", isVerified: true }),
    Report.countDocuments({ status: "open" }),
  ]);

  const out = { workers: { pending, approved, banned, removed, rejected, verified }, reportsOpen, traffic: null };

  // Visit aur scan ke numbers sirf Super Admin ke liye
  if (req.admin.role === "superAdmin") {
    const now = Date.now();
    const startToday = new Date(Math.floor((now + IST_MS) / 86400000) * 86400000 - IST_MS); // aaj raat 12 baje (IST) se
    const d7 = new Date(now - 7 * 86400000);
    const d30 = new Date(now - 30 * 86400000);

    const [today, last7, last30, top] = await Promise.all([
      periodStats(startToday),
      periodStats(d7),
      periodStats(d30),
      Visit.aggregate([
        { $match: { src: { $ne: null }, createdAt: { $gte: d30 } } },
        { $group: { _id: "$src", scans: { $sum: 1 } } },
        { $sort: { scans: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const names = await Source.find({ slug: { $in: top.map((t) => t._id) } }).select("slug name").lean();
    const nameOf = Object.fromEntries(names.map((n) => [n.slug, n.name]));

    out.traffic = {
      today,
      last7,
      last30,
      topSources: top.map((t) => ({ slug: t._id, name: nameOf[t._id] || t._id, scans: t.scans })),
    };
  }

  res.json(out);
});

export default router;