import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["call", "whatsapp", "share"], required: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: "Worker", required: true },
    src: { type: String, default: null },
  },
  { timestamps: true }
);

eventSchema.index({ type: 1, createdAt: -1 });
eventSchema.index({ src: 1, type: 1 }); // QR ke hisaab se call/WhatsApp ginti
eventSchema.index({ workerId: 1 }); // worker delete karte waqt
eventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export default mongoose.model("Event", eventSchema);