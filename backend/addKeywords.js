import mongoose from "mongoose";
import dotenv from "dotenv";
import Category from "./models/Category.js";

dotenv.config();

const kw = {
  plumber: ["nalka", "nal", "pipe", "tanki", "plumbar"],
  electrician: ["bijli", "wiring", "light", "fan", "board", "electrition"],
  rajmistri: ["mistri", "mistry", "mason", "chunai", "deewar", "construction"],
  carpenter: ["badhai", "lakdi", "furniture", "darwaza", "carpentar"],
  painter: ["rang", "paint", "putai", "rangai"],
  "tile-fitter": ["tiles", "tile", "marble", "floor"],
  mazdoor: ["majdur", "labour", "labor", "dihadi"],
  "kachra-uthane-wala": ["kachra", "garbage", "kooda", "safai"],
  "tuition-school": ["tuition", "teacher", "padhai", "tution"],
  "bike-mechanic": ["bike", "motorcycle", "scooter"],
  "car-mechanic": ["car", "gaadi", "gadi"],
  "ac-fridge-repair": ["ac", "fridge", "cooler", "refrigerator"],
};

await mongoose.connect(process.env.MONGO_URI);
for (const [slug, keywords] of Object.entries(kw)) {
  await Category.updateOne({ slug }, { $set: { keywords } });
}
console.log("Keywords jud gaye");
await mongoose.disconnect();