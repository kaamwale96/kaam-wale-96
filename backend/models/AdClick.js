import mongoose from "mongoose";

// Kis browser ne kis ad par click kiya (alag log ginne ke liye). Koi naam ya number nahi, sirf random ID.
const adClickSchema = new mongoose.Schema(
  {
    bannerId: { type: mongoose.Schema.Types.ObjectId, ref: "Banner", required: true },
    vid: { type: String, required: true, maxlength: 40 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

adClickSchema.index({ bannerId: 1, vid: 1 }, { unique: true });
adClickSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 }); // 180 din baad apne aap hat jata hai

export default mongoose.model("AdClick", adClickSchema);