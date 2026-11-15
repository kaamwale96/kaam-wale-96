import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1); // Render ke peeche rate limit sahi chalne ke liye
app.use(helmet());
const origins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(cors({ origin: origins }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (req, res) => {
  res.json({ ok: true, app: "KaamWale96" });
});

app.use("/api", publicRoutes);
app.use("/api/admin", adminRoutes);

// Jo API exist nahi karti
app.use("/api", (req, res) => res.status(404).json({ msg: "Ye API nahi mili" }));

// Koi bhi error aaye to server band nahi hoga (Express 5 async errors khud yahan bhejta hai)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ msg: "Data sahi format me nahi hai" });
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ msg: "Photo bahut badi hai" });
  if (err.name === "MulterError") return res.status(400).json({ msg: "Photo sahi nahi hai" });
  if (err.cloudinary) {
    console.error("Cloudinary error:", err.message); // asli wajah yahan dikhegi
    return res.status(502).json({ msg: "Photo upload nahi hui, thodi der baad try karein" });
  }
  if (err.name === "CastError") return res.status(404).json({ msg: "Nahi mila" });
  if (err.name === "ValidationError") {
    return res.status(400).json({ msg: Object.values(err.errors)[0]?.message || "Details sahi nahi hain" });
  }
  console.error(err);
  res.status(500).json({ msg: "Kuch gadbad ho gayi, thodi der baad try karein" });
});

const start = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
    app.listen(process.env.PORT, () =>
      console.log(`Server chal raha hai: http://localhost:${process.env.PORT}`)
    );
  } catch (err) {
    console.error("Connection fail:", err.message);
    process.exit(1);
  }
};

start();