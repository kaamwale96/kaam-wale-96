import mongoose from "mongoose";
import dotenv from "dotenv";
import Town from "./models/Town.js";
import Area from "./models/Area.js";
import Category from "./models/Category.js";
import Worker from "./models/Worker.js";
import Source from "./models/Source.js";
import Visit from "./models/Visit.js";
import Event from "./models/Event.js";
import Report from "./models/Report.js";
import Banner from "./models/Banner.js";
import Admin from "./models/Admin.js";

dotenv.config();
await mongoose.connect(process.env.MONGO_URI);

const models = { Town, Area, Category, Worker, Source, Visit, Event, Report, Banner, Admin };
for (const [name, M] of Object.entries(models)) {
  const dropped = await M.syncIndexes();
  console.log(name.padEnd(9), dropped.length ? `hataye: ${dropped.join(", ")}` : "theek");
}
await mongoose.disconnect();