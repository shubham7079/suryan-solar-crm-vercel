import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.patch("/", requireAuth, async (req, res, next) => {
  try {
    const parsed = z.object({ name: z.string().trim().min(2).max(100) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Name must be between 2 and 100 characters." });
    const profile = await prisma.user.update({
      where: { id: req.auth!.userId },
      data: { name: parsed.data.name },
      select: { name: true },
    });
    return res.json({ success: true, data: profile });
  } catch (error) { next(error); }
});

export default router;
