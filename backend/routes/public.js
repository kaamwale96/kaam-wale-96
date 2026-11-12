import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import Town from "../models/Town.js";
import Area from "../models/Area.js";
import Category from "../models/Category.js";
import Worker from "../models/Worker.js";
import Visit from "../models/Visit.js";
import { PHONE_RE, parseRate } from "../utils/validators.js";

const router = Router();

const registerLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 5,
  message: { msg: "Aaj ki limit poori ho gayi, kal try karein" },
});
const visitLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30 });

const getTown = (slug) =>
  Town.findOne({ slug: String(slug || process.env.DEFAULT_TOWN).toLowerCase(), isActive: true });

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

// Approved workers (public)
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
  if (req.query.area) filter.areaId = String(req.query.area);

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);

  const [items, total] = await Promise.all([
    Worker.find(filter)
      .select("name phone headline categories areaId experience rate isAvailable isVerified isFeatured")
      .populate("categories", "name_hi name_en slug icon")
      .populate("areaId", "name")
      .sort({ isAvailable: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Worker.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

// Self registration -> pending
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
      areaId: areaId || undefined,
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

// QR scan tracking
router.post("/visit", visitLimiter, async (req, res) => {
  const src = String(req.body.src || "").toLowerCase();
  if (!/^[a-z0-9-]{1,50}$/.test(src)) return res.status(400).json({ ok: false });
  await Visit.create({ src, page: String(req.body.page || "home").slice(0, 30) });
  res.json({ ok: true });
});

export default router;