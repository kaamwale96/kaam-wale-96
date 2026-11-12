import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import Admin from "./models/Admin.js";

dotenv.config();

const [email, password, name = "Super Admin"] = process.argv.slice(2);

if (!email || !password || password.length < 8) {
  console.log("Use: node createAdmin.js email password(8+ akshar) \"Naam\"");
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);
const passwordHash = await bcrypt.hash(password, 10);

await Admin.findOneAndUpdate(
  { email: email.toLowerCase() },
  { name, email: email.toLowerCase(), passwordHash, role: "superAdmin" },
  { upsert: true, returnDocument: "after" }
);

console.log("Super Admin ban gaya:", email);
await mongoose.disconnect();