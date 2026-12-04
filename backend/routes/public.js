import { Router } from "express";
import { memo } from "../utils/cache.js";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import Town from "../models/Town.js";
import Area from "../models/Area.js";
import Category from "../models/Category.js";
import Worker from "../models/Worker.js";
import Visit from "../models/Visit.js";
import Source from "../models/Source.js";
import Event from "../models/Event.js";
import Report from "../models/Report.js";
import Banner from "../models/Banner.js";
import AdClick from "../models/AdClick.js";
import { PHONE_RE, REPORT_TYPES, EVENT_TYPES, SLUG_RE, escapeRe, parseRate } from "../utils/validators.js";

const router = Router();

const limiter = (windowMs, limit, msg = "Thodi der baad try karein") =>
  rateLimit({ windowMs, limit, message: { msg } });

const registerLimiter = limiter(24 * 60 * 60 * 1000, 5, "Aaj ki limit poori ho gayi, kal try karein");
const reportLimiter = limiter(60 * 60 * 1000, 5, "Aapne kaafi shikayat bhej di hain, thodi der baad try karein");
const visitLimiter = limiter(60 * 1000, 30);
const eventLimiter = limiter(60 * 1000, 60);
const searchLimiter = limiter(60 * 1000, 180);

const PUBLIC_FIELDS = "name phone headline categories areaId experience rate isAvailable isVerified isFeatured photo";
const withRefs = (q) => q.populate("categories", "name_hi name_en slug icon").populate("areaId", "name");

const getTown = (slug) => {
  const s = String(slug || process.env.DEFAULT_TOWN).toLowerCase();
  if (!SLUG_RE.test(s)) return Promise.resolve(null);
  return memo(`town:${s}`, 60000, () => Town.findOne({ slug: s, isActive: true }).lean());
};

// kin categories me abhi approved worker hain (30 second ke liye yaad rakho)
const liveCatIds = (townId) =>
  memo(`live:${townId}`, 30000, () => Worker.distinct("categories", { status: "approved", townId }));
const cleanSrc = (v) => {
  const s = String(v || "").toLowerCase();
  return SLUG_RE.test(s) ? s : null;
};

// Categories
// /categories            -> sab active (join form ke liye)
// /categories?live=1     -> sirf wahi jinme approved worker hain (home page ke liye)
router.get("/categories", async (req, res) => {
  if (req.query.live) {
    const town = await getTown(req.query.town);
    if (!town) return res.json([]);
    res.set("Cache-Control", "public, max-age=10, stale-while-revalidate=30");
    const list = await memo(`cats:live:${town._id}`, 15000, async () => {
      const ids = await liveCatIds(town._id);
      return Category.find({ isActive: true, _id: { $in: ids } }).sort("order").lean();
    });
    return res.json(list);
  }
  // admin ke forms yahi mangte hain, isliye isme browser cache nahi
  res.json(await Category.find({ isActive: true }).sort("order").lean());
});

router.get("/areas", async (req, res) => {
  const town = await getTown(req.query.town);
  if (!town) return res.json([]);
  res.json(await memo(`areas:${town._id}`, 60000, () => Area.find({ townId: town._id }).sort("name").lean()));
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
    res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=45");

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
 const liveIds = await liveCatIds(town._id);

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

// Self registration -> pending (photo yahan se nahi aati, sirf admin lagata hai)
router.post("/workers/register", registerLimiter, async (req, res) => {
  const { name, phone, headline, categories, areaId, experience, rate, consent, website } = req.body;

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

  // Ad: dikha (ad_view) ya click hua (ad)
  if (type === "ad" || type === "ad_view") {
    if (!mongoose.isValidObjectId(bannerId)) return res.status(400).json({ ok: false });

    if (type === "ad_view") {
      await Banner.updateOne({ _id: bannerId }, { $inc: { views: 1 } });
      return res.json({ ok: true });
    }

    const r = await Banner.updateOne({ _id: bannerId }, { $inc: { clicks: 1 } });
    if (!r.matchedCount) return res.status(404).json({ ok: false });

    const vid = String(req.body.vid || "");
    if (/^[a-zA-Z0-9-]{8,40}$/.test(vid)) {
      try {
        await AdClick.create({ bannerId, vid });
        await Banner.updateOne({ _id: bannerId }, { $inc: { uniqueClicks: 1 } }); // is browser ka pehla click
      } catch (e) {
        if (e.code !== 11000) throw e; // pehle bhi click kar chuka hai, bas kul click badhega
      }
    }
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
  const list = await memo("banners", 30000, () => {
    const now = new Date();
    return Banner.find({
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .sort("order")
      .select("type title text image linkUrl placement")
      .lean();
  });

  res.set("Cache-Control", "public, max-age=60");
  res.json(list);
});

export default router;