import mongoose from "mongoose";

const visitSchema = new mongoose.Schema(
  {
    src: { type: String, required: true, lowercase: true, trim: true },
    page: { type: String, default: "home" },
  },
  { timestamps: true }
);

visitSchema.index({ src: 1, createdAt: -1 });

export default mongoose.model("Visit", visitSchema);