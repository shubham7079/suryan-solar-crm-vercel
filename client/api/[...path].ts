import type { Request, Response } from "express";

export default async function handler(req: Request, res: Response): Promise<void> {
  if (!process.env.DATABASE_URL) {
    res.status(503).json({
      success: false,
      code: "DATABASE_NOT_CONFIGURED",
      message: "The API is deployed, but a hosted MySQL DATABASE_URL has not been configured.",
    });
    return;
  }

  try {
    const { default: app } = await import("../../server/server/src/app.js");
    app(req, res);
  } catch (error) {
    console.error("Failed to initialize the API application:", error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "The API could not be initialized.",
      });
    }
  }
}
