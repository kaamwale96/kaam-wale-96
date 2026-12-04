import mongoose from "mongoose";

const bannerSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["message", "ad"], required: true },
    title: { type: String, trim: true, maxlength: 60 },
    text: { type: String, trim: true, maxlength: 300 },
    image: { url: String, publicId: String },
    linkUrl: { type: String, trim: true, maxlength: 300 },
    placement: { type: String, enum: ["top", "home", "list"], default: "top" },
    isActive: { type: Boolean, default: true },
    startsAt: { type: Date },
    endsAt: { type: Date },
    clicks: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    uniqueClicks: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("Banner", bannerSchema);