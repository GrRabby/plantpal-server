import dotenv from "dotenv";
dotenv.config();

import { createApp } from "./app";
import { connectDB } from "./config/db";

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectDB();

    const app = createApp();

    app.listen(PORT, () => {
      console.log(`🌱 PlantPal server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("❌ Failed to start server:", err);
    process.exit(1);
  }
};

start();
