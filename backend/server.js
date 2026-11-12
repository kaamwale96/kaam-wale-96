import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json({ limit: "100kb" }));
app.set("trust proxy", 1); // Render ke peeche rate limit sahi chalne ke liye
app.use("/api", publicRoutes);
app.use("/api/admin", adminRoutes);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ msg: "Kuch gadbad ho gayi, thodi der baad try karein" });
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, app: "KaamWale96" });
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