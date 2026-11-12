import mongoose from "mongoose";

const areaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    townId: { type: mongoose.Schema.Types.ObjectId, ref: "Town", required: true },
  },
  { timestamps: true }
);

areaSchema.index({ townId: 1, name: 1 }, { unique: true });

export default mongoose.model("Area", areaSchema);