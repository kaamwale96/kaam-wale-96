import mongoose from "mongoose";

const visitSchema = new mongoose.Schema(
  {
    src: { type: String, lowercase: true, trim: true, default: null }, // null = seedha aaya
    vid: { type: String, maxlength: 40 }, // random anonymous browser ID
    page: { type: String, default: "home" },
  },
  { timestamps: true }
);

visitSchema.index({ src: 1, createdAt: -1 });
visitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 }); // 180 din baad auto delete

export default mongoose.model("Visit", visitSchema);