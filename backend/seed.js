import mongoose from "mongoose";
import dotenv from "dotenv";
import Town from "./models/Town.js";
import Area from "./models/Area.js";
import Category from "./models/Category.js";

dotenv.config();

const G = {
  ghar: { slug: "ghar-ka-kaam", name_hi: "घर और निर्माण का काम", name_en: "Home & Construction" },
  repair: { slug: "repair", name_hi: "मैकेनिक और रिपेयर", name_en: "Mechanic & Repair" },
  safai: { slug: "safai", name_hi: "सफाई और कचरा", name_en: "Cleaning & Waste" },
  mazdoor: { slug: "mazdoor", name_hi: "मज़दूर और हेल्पर", name_en: "Labour & Helper" },
  padhai: { slug: "padhai", name_hi: "पढ़ाई और ट्यूशन", name_en: "Tuition & Education" },
  anya: { slug: "anya", name_hi: "अन्य सेवाएँ", name_en: "Other Services" },
};

// [slug, hindi, english, icon, group, rate unit]
const list = [
  ["rajmistri", "राजमिस्त्री", "Mason", "🧱", G.ghar, "per_day"],
  ["tile-fitter", "टाइल लगाने वाला", "Tile Fitter", "🔲", G.ghar, "per_day"],
  ["electrician", "इलेक्ट्रीशियन", "Electrician", "💡", G.ghar, "per_visit"],
  ["plumber", "प्लंबर", "Plumber", "🚿", G.ghar, "per_visit"],
  ["carpenter", "कारपेंटर", "Carpenter", "🪚", G.ghar, "per_day"],
  ["painter", "पेंटर", "Painter", "🎨", G.ghar, "per_day"],
  ["welder", "वेल्डर", "Welder", "🔥", G.ghar, "per_job"],
  ["pop-false-ceiling", "POP / फॉल्स सीलिंग", "POP / False Ceiling", "🏠", G.ghar, "per_job"],
  ["bike-mechanic", "बाइक मैकेनिक", "Bike Mechanic", "🏍️", G.repair, "per_job"],
  ["car-mechanic", "कार मैकेनिक", "Car Mechanic", "🚗", G.repair, "per_job"],
  ["ac-fridge-repair", "AC / फ्रिज रिपेयर", "AC / Fridge Repair", "❄️", G.repair, "per_visit"],
  ["mobile-repair", "मोबाइल रिपेयर", "Mobile Repair", "📱", G.repair, "per_job"],
  ["kachra-uthane-wala", "कचरा उठाने वाला", "Garbage Pickup", "🗑️", G.safai, "per_month"],
  ["safai-karmi", "सफाई कर्मी", "Cleaner", "🧹", G.safai, "per_month"],
  ["septic-tank-safai", "सेप्टिक टैंक सफाई", "Septic Tank Cleaning", "🚛", G.safai, "per_job"],
  ["mazdoor", "मज़दूर", "Labour", "👷", G.mazdoor, "per_day"],
  ["helper", "हेल्पर", "Helper", "🤝", G.mazdoor, "per_day"],
  ["tuition-school", "स्कूल ट्यूशन", "School Tuition", "📚", G.padhai, "per_month"],
  ["tuition-coaching", "कोचिंग / प्रतियोगी परीक्षा", "Coaching", "🎓", G.padhai, "per_month"],
  ["computer-class", "कंप्यूटर क्लास", "Computer Class", "💻", G.padhai, "per_month"],
  ["driver", "ड्राइवर", "Driver", "🚙", G.anya, "per_day"],
  ["tractor-jcb", "ट्रैक्टर / JCB", "Tractor / JCB", "🚜", G.anya, "per_hour"],
  ["tent-house", "टेंट हाउस", "Tent House", "⛺", G.anya, "per_job"],
  ["cook", "खाना बनाने वाला", "Cook", "🍳", G.anya, "per_day"],
].map(([slug, name_hi, name_en, icon, group, defaultRateUnit], i) => ({
  slug, name_hi, name_en, icon, group, defaultRateUnit, order: i + 1,
}));

const areas = ["Pahari Road", "Karwi Bazaar", "Railway Station Road"];

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const town = await Town.findOneAndUpdate(
    { slug: "karwi" },
    { name: "Karwi", slug: "karwi", district: "Chitrakoot", state: "Uttar Pradesh" },
    { upsert: true, returnDocument: "after" }
  );

  for (const name of areas) {
    await Area.findOneAndUpdate({ townId: town._id, name }, { name, townId: town._id }, { upsert: true });
  }

  for (const c of list) {
    await Category.findOneAndUpdate({ slug: c.slug }, c, { upsert: true });
  }

  console.log(`Seed ho gaya: 1 town, ${areas.length} areas, ${list.length} categories`);
  await mongoose.disconnect();
};

run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});