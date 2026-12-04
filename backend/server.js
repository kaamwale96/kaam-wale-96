import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import dotenv from "dotenv";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(compression({ threshold: 1024 })); // 1KB se chhote jawab compress nahi hote

const origins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(cors({ origin: origins, maxAge: 7200 })); // browser 2 ghante tak preflight yaad rakhe

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => res.send("Kaam Wale 96 API chal raha hai"));
app.get("/api/health", (req, res) => {
  res.json({ ok: true, app: "KaamWale96" });
});

// Admin ka data kabhi cache na ho
app.use("/api/admin", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Har instance ek baar database se judta hai, phir wahi connection chalta hai
let connecting = null;
const connectDB = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  connecting ||= mongoose
    .connect(process.env.MONGO_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
    .catch((e) => {
      connecting = null;
      throw e;
    });
  return connecting;
};
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (e) {
    next(e);
  }
});

app.use("/api", publicRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api", (req, res) => res.status(404).json({ msg: "Ye API nahi mili" }));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ msg: "Data sahi format me nahi hai" });
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ msg: "Photo bahut badi hai" });
  if (err.name === "MulterError") return res.status(400).json({ msg: "Photo sahi nahi hai" });
  if (err.cloudinary) {
    console.error("Cloudinary error:", err.message);
    return res.status(502).json({ msg: "Photo upload nahi hui, thodi der baad try karein" });
  }
  if (err.name === "CastError") return res.status(404).json({ msg: "Nahi mila" });
  if (err.name === "ValidationError") {
    return res.status(400).json({ msg: Object.values(err.errors)[0]?.message || "Details sahi nahi hain" });
  }
  console.error(err);
  res.status(500).json({ msg: "Kuch gadbad ho gayi, thodi der baad try karein" });
});

// Render par ya apne computer par: server chalta rahega. (Vercel par app.listen nahi chalta.)
if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      console.log("MongoDB connected");
      app.listen(process.env.PORT || 5000, () =>
        console.log(`Server chal raha hai: http://localhost:${process.env.PORT || 5000}`)
      );
    })
    .catch((err) => {
      console.error("Connection fail:", err.message);
      process.exit(1);
    });
}

export default app;