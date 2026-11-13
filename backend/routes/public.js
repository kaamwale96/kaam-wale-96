import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import multer from "multer";
import Town from "../models/Town.js";
import Area from "../models/Area.js";
import Category from "../models/Category.js";
import Worker from "../models/Worker.js";
import Visit from "../models/Visit.js";
import Source from "../models/Source.js";
import Event from "../models/Event.js";
import Report from "../models/Report.js";
import Banner from "../models/Banner.js";
import { PHONE_RE, REPORT_TYPES, EVENT_TYPES, SLUG_RE, escapeRe, parseRate } from "../utils/validators.js";
import { cleanImage, cloudinaryReady, isImageBuffer, uploadImage } from "../utils/cloudinary.js";

const router = Router();

const limiter = (windowMs, limit, msg = "Thodi der baad try karein") =>
  rateLimit({ windowMs, limit, message: { msg } });

const registerLimiter = limiter(24 * 60 * 60 * 1000, 5, "Aaj ki limit poori ho gayi, kal try karein");
const uploadLimiter = limiter(60 * 60 * 1000, 3, "Photo upload ki limit poori ho gayi, thodi der baad try karein");
const reportLimiter = limiter(60 * 60 * 1000, 5, "Aapne kaafi shikayat bhej di hain, thodi der baad try karein");
const visitLimiter = limiter(60 * 1000, 30);
const eventLimiter = limiter(60 * 1000, 60);
const searchLimiter = limiter(60 * 1000, 60);

const PUBLIC_FIELDS = "name phone headline categories areaId experience rate isAvailable isVerified isFeatured photo";
const withRefs = (q) => q.populate("categories", "name_hi name_en slug icon").populate("areaId", "name");

const getTown = (slug) =>
  Town.findOne({ slug: String(slug || process.env.DEFAULT_TOWN).toLowerCase(), isActive: true });

const cleanSrc = (v) => {
  const s = String(v || "").toLowerCase();
  return SLUG_RE.test(s) ? s : null;
};

// Categories
// /categories            -> sab active (join form ke liye)
// /categories?live=1     -> sirf wahi jinme approved worker hain (home page ke liye)
router.get("/categories", async (req, res) => {
  const filter = { isActive: true };
  if (req.query.live) {
    const town = await getTown(req.query.town);
    const ids = town ? await Worker.distinct("categories", { status: "approved", townId: town._id }) : [];
    filter._id = { $in: ids };
  }
  res.json(await Category.find(filter).sort("order").lean());
});

router.get("/areas", async (req, res) => {
  const town = await getTown(req.query.town);
  if (!town) return res.json([]);
  res.json(await Area.find({ townId: town._id }).sort("name").lean());
});

// Approved workers (public list)
router.get("/workers", async (req, res) => {
  const town = await getTown(req.query.town);
  if (!town) return res.json({ items: [], total: 0 });

  const filter = { status: "approved", townId: town._id };

  if (req.query.category) {
    const cat = await Category.findOne({ slug: String(req.query.category).toLowerCase(), isActive: true });
    if (!cat) return res.json({ items: [], total: 0 });
    filter.categories = cat._id;
  } else if (req.query.group) {
    const cats = await Category.find({ "group.slug": String(req.query.group), isActive: true }).select("_id");
    filter.categories = { $in: cats.map((c) => c._id) };
  }
  if (req.query.area && mongoose.isValidObjectId(req.query.area)) filter.areaId = req.query.area;

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);

  const [items, total] = await Promise.all([
    withRefs(Worker.find(filter).select(PUBLIC_FIELDS))
      .sort({ isAvailable: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Worker.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

// Ek worker ka profile (share link ke liye)
router.get("/workers/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ msg: "Nahi mila" });
  const w = await withRefs(Worker.findOne({ _id: req.params.id, status: "approved" }).select(PUBLIC_FIELDS)).lean();
  if (!w) return res.status(404).json({ msg: "Nahi mila" });
  res.json(w);
});

// Search: naam, kaam, headline aur Hinglish keywords
router.get("/search", searchLimiter, async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 40);
  const town = await getTown(req.query.town);
  if (q.length < 2 || !town) return res.json({ categories: [], workers: [] });

  const re = new RegExp(escapeRe(q), "i");
  const liveIds = await Worker.distinct("categories", { status: "approved", townId: town._id });

  const categories = await Category.find({
    isActive: true,
    _id: { $in: liveIds },
    $or: [{ name_hi: re }, { name_en: re }, { slug: re }, { keywords: re }],
  })
    .sort("order")
    .limit(6)
    .lean();

  const workers = await withRefs(
    Worker.find({
      status: "approved",
      townId: town._id,
      $or: [{ name: re }, { headline: re }, { categories: { $in: categories.map((c) => c._id) } }],
    }).select(PUBLIC_FIELDS)
  )
    .sort({ isAvailable: -1, createdAt: -1 })
    .limit(20)
    .lean();

  res.json({ categories, workers });
});

// Photo upload: browser seedha Cloudinary se baat nahi karta, photo pehle backend par aati hai
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 400 * 1024, files: 1 } });

// Poori site ke liye din ki seema (hacker kitne bhi IP use kare, isse zyada nahi)
const DAILY_CAP = Number(process.env.PUBLIC_UPLOAD_DAILY_CAP) || 60;
let capDay = "";
let capCount = 0;
function underDailyCap() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) {
    capDay = today;
    capCount = 0;
  }
  if (capCount >= DAILY_CAP) return false;
  capCount++;
  return true;
}

router.post("/upload-photo", uploadLimiter, upload.single("photo"), async (req, res) => {
  if (!cloudinaryReady()) return res.status(503).json({ msg: "Photo upload abhi band hai" });
  if (!req.file || !isImageBuffer(req.file.buffer)) {
    return res.status(400).json({ msg: "Sirf JPG, PNG ya WEBP photo chalegi" });
  }
  if (!underDailyCap()) return res.status(429).json({ msg: "Aaj photo ki limit poori ho gayi, kal try karein" });

  res.json(await uploadImage(req.file.buffer, req.file.mimetype, "workers"));
});

// Self registration -> pending
router.post("/workers/register", registerLimiter, async (req, res) => {
  const { name, phone, headline, categories, areaId, experience, rate, photo, consent, website } = req.body;

  if (website) return res.json({ ok: true }); // honeypot

  if (!name || !PHONE_RE.test(String(phone)) || consent !== true) {
    return res.status(400).json({ msg: "Details sahi nahi hain" });
  }
  if (!Array.isArray(categories) || categories.length === 0 || categories.length > 5) {
    return res.status(400).json({ msg: "1 se 5 kaam chunein" });
  }

  const town = await getTown();
  const cats = await Category.find({ slug: { $in: categories.map(String) }, isActive: true }).select("_id");
  if (!town || cats.length === 0) return res.status(400).json({ msg: "Kaam sahi nahi hai" });

  try {
    await Worker.create({
      name: String(name).trim().slice(0, 60),
      phone: String(phone),
      headline: String(headline || "").trim().slice(0, 80),
      photo: cleanImage(photo, "workers"),
      categories: cats.map((c) => c._id),
      townId: town._id,
      areaId: mongoose.isValidObjectId(areaId) ? areaId : undefined,
      experience: Number(experience) || undefined,
      rate: parseRate(rate),
      consent: true,
      status: "pending",
      source: "self-registered",
    });
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ msg: "Ye number pehle se juda hai" });
    throw e;
  }
});

// QR landing: is dukaan ke liye kaun si categories (sirf active wali)
router.get("/source/:slug", async (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  if (!SLUG_RE.test(slug)) return res.status(404).json({ msg: "Nahi mila" });

  const s = await Source.findOne({ slug }).lean();
  if (!s) return res.status(404).json({ msg: "Nahi mila" });

  const active = await Category.find({ slug: { $in: s.categories || [] }, isActive: true }).select("slug");
  const ok = new Set(active.map((c) => c.slug));
  res.json({ name: s.name, shopType: s.shopType || "", categories: (s.categories || []).filter((c) => ok.has(c)) });
});

// Visit track (ek browser session = ek visit)
router.post("/visit", visitLimiter, async (req, res) => {
  const vid = String(req.body.vid || "");
  if (!/^[a-zA-Z0-9-]{8,40}$/.test(vid)) return res.status(400).json({ ok: false });
  await Visit.create({ vid, src: cleanSrc(req.body.src), page: String(req.body.page || "home").slice(0, 30) });
  res.json({ ok: true });
});

// Call / WhatsApp / Share click aur ad click
router.post("/event", eventLimiter, async (req, res) => {
  const { type, workerId, bannerId } = req.body;

  if (type === "ad") {
    if (!mongoose.isValidObjectId(bannerId)) return res.status(400).json({ ok: false });
    await Banner.updateOne({ _id: bannerId }, { $inc: { clicks: 1 } });
    return res.json({ ok: true });
  }

  if (!EVENT_TYPES.includes(type) || !mongoose.isValidObjectId(workerId)) return res.status(400).json({ ok: false });
  await Event.create({ type, workerId, src: cleanSrc(req.body.src) });
  res.json({ ok: true });
});

// Customer ki shikayat -> admin ke Help inbox me
router.post("/reports", reportLimiter, async (req, res) => {
  const { workerId, type, note } = req.body;
  if (!mongoose.isValidObjectId(workerId) || !REPORT_TYPES.includes(type)) {
    return res.status(400).json({ msg: "Details sahi nahi hain" });
  }
  const exists = await Worker.exists({ _id: workerId, status: "approved" });
  if (!exists) return res.status(404).json({ msg: "Nahi mila" });

  await Report.create({ workerId, type, note: String(note || "").trim().slice(0, 200) });
  res.json({ ok: true });
});

// Site ke message aur ads (sirf chalu aur date ke andar wale)
router.get("/banners", async (req, res) => {
  const now = new Date();
  const list = await Banner.find({
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort("order")
    .select("type title text image linkUrl placement")
    .lean();

  res.set("Cache-Control", "public, max-age=60");
  res.json(list);
});

export default router;