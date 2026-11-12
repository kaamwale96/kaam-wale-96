import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["superAdmin", "townAdmin"], default: "townAdmin" },
    townId: { type: mongoose.Schema.Types.ObjectId, ref: "Town" },
  },
  { timestamps: true }
);

export default mongoose.model("Admin", adminSchema);