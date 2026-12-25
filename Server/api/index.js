import app from "../App.js";
import { connectDB } from "../Database/DBConnect.js";

export default async function handler(req, res) {
  // Let /health respond immediately even if MongoDB is unavailable
  if (req.url === "/health" || req.url?.startsWith("/health?")) {
    return app(req, res);
  }

  try {
    await connectDB();
    return app(req, res);
  } catch (error) {
    console.error("Serverless initialization error:", error.name, error.message);
    return res.status(500).json({
      status: "error",
      message: "Database connection failed",
      reason: error.code || error.name,
    });
  }
}
