import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, "Config", "config.env") });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";

import { connectDB } from "./Database/DBConnect.js";
import { AuthRouter } from "./Routes/Auth.Routes.js";
import { CourseRouter } from "./Routes/Course.Routes.js";
import { LessonRouter } from "./Routes/Lesson.Routes.js";
import { ReviewRouter } from "./Routes/Review.Routes.js";
import { PaymentRouter, webhookHandler } from "./Routes/Payment.Routes.js";
import { CartRouter } from "./Routes/Cart.Routes.js";
import { CategoryRouter } from "./Routes/Category.Routes.js";
import { errorHandler, notFound } from "./Middlewares/ErrorHandlingMw.js";

const app = express();

// Trust first reverse proxy (Render, Railway, Vercel) for accurate client IPs in rate limiting
app.set("trust proxy", 1);

// Security middleware
app.use(helmet());

// Support one or multiple comma-separated CLIENT_URL origins, ignoring trailing slashes
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

// Compression
app.use(compression());

// Logging
if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

// Webhook endpoint (MUST be registered before express.json() so Stripe receives the raw Buffer body)
app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  webhookHandler,
);

// Body parsing
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// API Routes
app.use("/api/v1/auth", AuthRouter);
app.use("/api/v1/courses", CourseRouter);
app.use("/api/v1/lessons", LessonRouter);
app.use("/api/v1/reviews", ReviewRouter);
app.use("/api/v1/payments", PaymentRouter);
app.use("/api/v1/cart", CartRouter);
app.use("/api/v1/categories", CategoryRouter);

// Handle undefined routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

// Connect immediately on persistent Node hosts (on Vercel, api/index.js awaits connectDB per invocation)
if (!process.env.VERCEL) {
  connectDB();
}

export default app;
