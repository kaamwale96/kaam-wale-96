import mongoose from "mongoose";
import { RATE_UNITS, PHONE_RE } from "../utils/validators.js";

const workerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, unique: true, match: [PHONE_RE, "Sahi 10 digit mobile number daalein"] },
    headline: { type: String, trim: true, maxlength: 80 },
    photo: { url: String, publicId: String },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    townId: { type: mongoose.Schema.Types.ObjectId, ref: "Town", required: true },
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: "Area" },
    experience: { type: Number, min: 0, max: 60 },
    rate: {
      amount: { type: Number, min: 0 },
      unit: { type: String, enum: RATE_UNITS },
    },

    // GeoJSON: coordinates = [longitude, latitude]
    location: {
      type: { type: String, enum: ["Point"] },
      coordinates: { type: [Number], default: undefined },
    },

    status: { type: String, enum: ["pending", "approved", "rejected", "banned", "removed"], default: "pending" },
    banReason: { type: String, maxlength: 200 },
    bannedAt: { type: Date },
    removedAt: { type: Date },
    source: { type: String, enum: ["manual", "self-registered"], default: "manual" },
    consent: { type: Boolean, required: true },

    isAvailable: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    featuredUntil: { type: Date },
  },
  { timestamps: true }
);

workerSchema.index({ townId: 1, status: 1, categories: 1, isAvailable: -1, createdAt: -1 }); // public list (kaam ke saath)
workerSchema.index({ townId: 1, status: 1, isAvailable: -1, createdAt: -1 }); // public list (bina kaam)
workerSchema.index({ status: 1, createdAt: -1 }); // admin list
workerSchema.index({ townId: 1, status: 1, createdAt: -1 }); // town admin list
workerSchema.index({ location: "2dsphere" });

export default mongoose.model("Worker", workerSchema);