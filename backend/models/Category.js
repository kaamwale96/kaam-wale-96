import mongoose from "mongoose";
import { RATE_UNITS } from "../utils/validators.js";

const categorySchema = new mongoose.Schema(
  {
    name_hi: { type: String, required: true, trim: true },
    name_en: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    icon: { type: String, default: "🛠️" },
    keywords: [{ type: String, lowercase: true, trim: true, maxlength: 30 }], // Hinglish search ke liye
    group: {
      slug: { type: String, required: true },
      name_hi: { type: String, required: true },
      name_en: { type: String, required: true },
    },
    defaultRateUnit: { type: String, enum: RATE_UNITS, default: "per_day" },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model("Category", categorySchema);