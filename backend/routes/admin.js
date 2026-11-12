import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import Worker from "../models/Worker.js";
import Category from "../models/Category.js";
import Town from "../models/Town.js";
import Source from "../models/Source.js";
import Visit from "../models/Visit.js";
import adminAuth from "../middleware/adminAuth.js";
import requireRole from "../middleware/requireRole.js";
import { PHONE_RE, RATE_UNITS, parseRate } from "../utils/validators.js";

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
const STATUSES = ["pending", "approved", "rejected", "banned"];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- Workers ---------- */

router.get("/workers", async (req, res) => {
  const filter = { ...scope(req) };
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;

  const q = String(req.query.q || "").trim().slice(0, 40);
  if (q) filter.$or = [{ name: new RegExp(escapeRe(q), "i") }, { phone: q }];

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
  const { name, phone, headline, categories, areaId, experience, rate } = req.body;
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
      categories: cats.map((c) => c._id),
      townId: town._id,
      areaId: areaId || undefined,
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

// Details edit
router.patch("/workers/:id", async (req, res) => {
  const b = req.body;
  const update = {};
  for (const k of ["name", "headline", "experience", "isVerified", "isAvailable", "isFeatured", "featuredUntil", "areaId"]) {
    if (k in b) update[k] = b[k];
  }
  if ("rate" in b) update.rate = parseRate(b.rate);
  if (Array.isArray(b.categories)) {
    const cats = await Category.find({ slug: { $in: b.categories.map(String) } }).select("_id");
    if (cats.length === 0) return res.status(400).json({ msg: "Kam se kam ek kaam chunein" });
    update.categories = cats.map((c) => c._id);
  }

  const w = await Worker.findOneAndUpdate({ _id: req.params.id, ...scope(req) }, update, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  res.json(w);
});

// Approve (pending ya banned dono ko approved kar deta hai = unban bhi yahi hai)
router.post("/workers/:id/approve", async (req, res) => {
  const w = await Worker.findOneAndUpdate(
    { _id: req.params.id, ...scope(req) },
    { status: "approved", banReason: null, bannedAt: null },
    { returnDocument: "after" }
  );
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  res.json(w);
});

router.post("/workers/:id/reject", async (req, res) => {
  const w = await Worker.findOneAndUpdate(
    { _id: req.params.id, ...scope(req) },
    { status: "rejected" },
    { returnDocument: "after" }
  );
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  res.json(w);
});

// Ban (wajah likhna zaroori)
router.post("/workers/:id/ban", async (req, res) => {
  const reason = String(req.body.reason || "").trim().slice(0, 200);
  if (!reason) return res.status(400).json({ msg: "Ban ki wajah likhna zaroori hai" });

  const w = await Worker.findOneAndUpdate(
    { _id: req.params.id, ...scope(req) },
    { status: "banned", banReason: reason, bannedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!w) return res.status(404).json({ msg: "Worker nahi mila" });
  res.json(w);
});

/* ---------- Categories (create/edit sirf Super Admin) ---------- */

const cleanGroup = (g) =>
  g && /^[a-z0-9-]{2,30}$/.test(g.slug || "") && g.name_hi && g.name_en
    ? { slug: g.slug, name_hi: String(g.name_hi).slice(0, 40), name_en: String(g.name_en).slice(0, 40) }
    : null;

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
      order: Number(order) || 0,
      defaultRateUnit: RATE_UNITS.includes(defaultRateUnit) ? defaultRateUnit : "per_day",
    });
    res.json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ msg: "Ye code pehle se hai" });
    throw e;
  }
});

// slug badla nahi ja sakta (links aur SEO me use hota hai). Hide karne ke liye isActive: false
router.patch("/categories/:id", requireRole("superAdmin"), async (req, res) => {
  const b = req.body;
  const update = {};
  for (const k of ["name_hi", "name_en", "icon", "order", "isActive"]) if (k in b) update[k] = b[k];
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

/* ---------- QR sources ---------- */

router.post("/sources", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const slug = String(req.body.slug || "").toLowerCase();
  if (!name || !/^[a-z0-9-]{1,50}$/.test(slug)) {
    return res.status(400).json({ msg: "Naam aur English code (a-z, 0-9, -) zaroori hai" });
  }
  const s = await Source.findOneAndUpdate({ slug }, { name, slug }, { upsert: true, returnDocument: "after" });
  res.json(s);
});

router.get("/sources", async (req, res) => {
  const [sources, counts] = await Promise.all([
    Source.find().sort({ createdAt: -1 }).lean(),
    Visit.aggregate([{ $group: { _id: "$src", scans: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [c._id, c.scans]));
  res.json(sources.map((s) => ({ ...s, scans: map[s.slug] || 0 })));
});

export default router;