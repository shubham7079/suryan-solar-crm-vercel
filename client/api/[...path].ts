import app from "../../server/server/src/app.js";
import type { Request, Response } from "express";

export default function handler(req: Request, res: Response): void {
  if (!process.env.DATABASE_URL) {
    res.status(503).json({
      success: false,
      code: "DATABASE_NOT_CONFIGURED",
      message: "The API is deployed, but a hosted MySQL DATABASE_URL has not been configured.",
    });
    return;
  }

  app(req, res);
}
