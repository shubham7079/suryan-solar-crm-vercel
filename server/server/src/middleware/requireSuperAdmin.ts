import type { NextFunction, Request, Response } from "express";

export function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.auth?.role !== "SUPER_ADMIN") {
    res.status(403).json({
      success: false,
      message: "Super Admin access required",
    });
    return;
  }

  next();
}
