import mongoose from "mongoose";
import { REPORT_TYPES } from "../utils/validators.js";

const reportSchema = new mongoose.Schema(
  {
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: "Worker", required: true },
    type: { type: String, enum: REPORT_TYPES, required: true },
    note: { type: String, trim: true, maxlength: 200 },
    status: { type: String, enum: ["open", "closed"], default: "open" },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ workerId: 1 });

export default mongoose.model("Report", reportSchema);