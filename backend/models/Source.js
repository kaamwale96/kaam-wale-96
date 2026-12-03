import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    shopType: { type: String, trim: true, maxlength: 40 }, // Hardware, Tiles...
    location: { type: String, trim: true, maxlength: 80 }, // mohalla ya elaka
    categories: [{ type: String }], // is QR par kaun se kaam (category slug) dikhane hain
    posterLine: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true }
);

export default mongoose.model("Source", sourceSchema);