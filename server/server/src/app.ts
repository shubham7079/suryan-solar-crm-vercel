import "dotenv/config";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import type { Request } from "express";
import cors from "cors";
import helmet from "helmet";
import { prisma } from "./lib/prisma.js";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/authRoutes.js";
import crmRoutes from "./routes/crmRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import paymentRoutes, { razorpayWebhook } from "./routes/paymentRoutes.js";
import platformAdminRoutes from "./routes/platformAdminRoutes.js";

const app = express();

app.use(helmet());

app.use(
  cors((req, callback) => {
    const origin = req.header("Origin");
    const requestHost = req.header("host");
    const allowedOrigins = new Set(
      [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        process.env.CLIENT_URL,
        process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
      ].filter((value): value is string => Boolean(value)),
    );

    let sameOrigin = false;
    if (origin && requestHost) {
      try {
        sameOrigin = new URL(origin).host.toLowerCase() === requestHost.toLowerCase();
      } catch {
        sameOrigin = false;
      }
    }

    if (!origin || allowedOrigins.has(origin) || sameOrigin) {
      callback(null, {
        origin: origin || false,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        allowedHeaders: ["Content-Type", "Authorization"],
      });
      return;
    }

    callback(new Error("Origin is not allowed by CORS"));
  }),
);

app.use(
  express.json({
    limit: "12mb",
    verify: (req, _res, buffer) => {
      (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    },
  }),
);
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/platform", platformAdminRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/payments", paymentRoutes);
app.post("/api/webhooks/razorpay", razorpayWebhook);
app.use("/api/v1", crmRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Solar ERP & CRM API is running",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health/database", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      message: "Database connection successful",
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    res.status(503).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred",
  });
});

const frontendDirectory = fileURLToPath(new URL("../public/", import.meta.url));
if (existsSync(frontendDirectory)) {
  app.use(express.static(frontendDirectory));
  app.get("/{*path}", (req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile("index.html", { root: frontendDirectory });
  });
}

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

export default app;
