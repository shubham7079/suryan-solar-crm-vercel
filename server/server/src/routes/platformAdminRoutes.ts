import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { UserRole } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireSuperAdmin } from "../middleware/requireSuperAdmin.js";
import {
  getIntegrationStatus,
  getPlatformSettings,
  type PlatformSettings,
} from "../services/platformSettings.js";

const router = Router();
router.use(requireAuth, requireSuperAdmin);

const manageableRoles = [
  "OWNER", "ADMIN", "SALES", "SURVEYOR", "DESIGNER", "PURCHASE", "STORE",
  "INSTALLER", "PROJECT_MANAGER", "ACCOUNTS", "SERVICE", "CUSTOMER", "STAFF",
] as const satisfies readonly UserRole[];

const modules = [
  "dashboard", "leads", "customers", "surveys", "products", "inventory",
  "warehouses", "quotations", "sales-orders", "projects", "procurement",
  "accounts", "installations", "service", "documents", "users", "settings",
] as const;

const actions = ["view", "create", "edit", "delete", "approve", "export"] as const;

async function writeAudit(
  req: import("express").Request,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown>,
) {
  await prisma.platformAuditLog.create({
    data: {
      actorUserId: req.auth!.userId,
      action,
      targetType,
      targetId,
      details: JSON.stringify(details),
      ipAddress: req.ip,
    },
  });
}

function isPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

router.get("/overview", async (_req, res, next) => {
  try {
    const [tenants, activeTenants, users, activeUsers, superAdmins] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { isActive: true } }),
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: "SUPER_ADMIN", isActive: true } }),
    ]);
    res.json({ success: true, data: { tenants, activeTenants, users, activeUsers, superAdmins } });
  } catch (error) {
    next(error);
  }
});

router.get("/tenants", async (_req, res, next) => {
  try {
    const tenants = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
        createdAt: true,
        _count: { select: { users: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, data: tenants });
  } catch (error) {
    next(error);
  }
});

router.post("/tenants", async (req, res, next) => {
  try {
    const parsed = z.object({
      name: z.string().trim().min(2).max(100),
      slug: z.string().trim().toLowerCase().min(3).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Enter a valid organization name and URL" });
    const tenant = await prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({ data: parsed.data });
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "CREATE",
          targetType: "Tenant",
          targetId: created.id,
          details: JSON.stringify({ name: created.name, slug: created.slug }),
          ipAddress: req.ip,
        },
      });
      return created;
    });
    res.status(201).json({ success: true, data: tenant });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) return res.status(409).json({ success: false, message: "An organization already uses that URL" });
    next(error);
  }
});

router.patch("/tenants/:id", async (req, res, next) => {
  try {
    const parsed = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      slug: z.string().trim().toLowerCase().min(3).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
      isActive: z.boolean().optional(),
    }).refine((value) => Object.keys(value).length > 0).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Provide a valid organization update" });
    const tenant = await prisma.tenant.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!tenant) return res.status(404).json({ success: false, message: "Organization not found" });
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tenant.update({ where: { id: tenant.id }, data: parsed.data });
      if (parsed.data.isActive === false) {
        await tx.session.deleteMany({ where: { user: { tenantId: tenant.id, role: { not: "SUPER_ADMIN" } } } });
      }
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: parsed.data.isActive === undefined ? "UPDATE" : parsed.data.isActive ? "ACTIVATE" : "SUSPEND",
          targetType: "Tenant",
          targetId: tenant.id,
          details: JSON.stringify(parsed.data),
          ipAddress: req.ip,
        },
      });
      return result;
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) return res.status(409).json({ success: false, message: "An organization already uses that URL" });
    next(error);
  }
});

router.get("/users", async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        tenantId: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        tenant: { select: { name: true, slug: true, isActive: true } },
      },
      orderBy: [{ tenant: { name: "asc" } }, { name: "asc" }],
    });
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
});

router.post("/users", async (req, res, next) => {
  try {
    const parsed = z.object({
      tenantId: z.string().min(1),
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
      password: z.string().min(6).max(72),
      role: z.enum(manageableRoles),
      customerId: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid user details" });
    const tenant = await prisma.tenant.findUnique({ where: { id: parsed.data.tenantId }, select: { id: true, isActive: true } });
    if (!tenant?.isActive) return res.status(404).json({ success: false, message: "Active organization not found" });
    if (parsed.data.role === "CUSTOMER" && (!parsed.data.customerId || !await prisma.customer.findFirst({ where: { id: parsed.data.customerId, tenantId: tenant.id }, select: { id: true } }))) {
      return res.status(400).json({ success: false, message: "Link customer portal users to a customer profile in that organization" });
    }
    const { password, ...userData } = parsed.data;
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { ...userData, passwordHash: await bcrypt.hash(password, 12) },
        select: { id: true, tenantId: true, name: true, email: true, role: true, isActive: true },
      });
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "CREATE",
          targetType: "User",
          targetId: created.id,
          details: JSON.stringify({ tenantId: tenant.id, email: created.email, role: created.role }),
          ipAddress: req.ip,
        },
      });
      return created;
    });
    res.status(201).json({ success: true, data: user });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) return res.status(409).json({ success: false, message: "That email already exists in this organization" });
    next(error);
  }
});

router.patch("/users/:id", async (req, res, next) => {
  try {
    const parsed = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
      role: z.enum(manageableRoles).optional(),
      isActive: z.boolean().optional(),
      customerId: z.string().nullable().optional(),
    }).refine((value) => Object.keys(value).length > 0).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Provide a valid user update" });
    const current = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true, tenantId: true, role: true, isActive: true } });
    if (!current) return res.status(404).json({ success: false, message: "User not found" });
    if (current.role === "SUPER_ADMIN") return res.status(409).json({ success: false, message: "Super Admin access can only be changed through the server CLI" });
    if (current.id === req.auth!.userId && parsed.data.isActive === false) return res.status(409).json({ success: false, message: "You cannot suspend your own account" });
    const nextRole = parsed.data.role ?? current.role;
    if (nextRole === "CUSTOMER") {
      const customerId = parsed.data.customerId;
      if (customerId === null || (customerId && !await prisma.customer.findFirst({ where: { id: customerId, tenantId: current.tenantId }, select: { id: true } }))) {
        return res.status(400).json({ success: false, message: "Choose a customer profile from the same organization" });
      }
    }
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.user.update({ where: { id: current.id }, data: parsed.data, select: { id: true, tenantId: true, name: true, email: true, role: true, isActive: true } });
      if (parsed.data.isActive === false || parsed.data.role !== undefined || parsed.data.email !== undefined) {
        await tx.session.deleteMany({ where: { userId: current.id } });
      }
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: parsed.data.isActive === undefined ? "UPDATE" : parsed.data.isActive ? "ACTIVATE" : "SUSPEND",
          targetType: "User",
          targetId: current.id,
          details: JSON.stringify({ ...parsed.data, ...(parsed.data.customerId ? { customerId: "[linked]" } : {}) }),
          ipAddress: req.ip,
        },
      });
      return result;
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) return res.status(409).json({ success: false, message: "That email already exists in this organization" });
    next(error);
  }
});

router.delete("/users/:id", async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true, tenantId: true, role: true, isActive: true, email: true } });
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    if (user.id === req.auth!.userId) return res.status(409).json({ success: false, message: "You cannot remove your own account" });
    if (user.role === "SUPER_ADMIN") return res.status(409).json({ success: false, message: "Super Admin access can only be changed through the server CLI" });
    if (user.role === "OWNER" && user.isActive && await prisma.user.count({ where: { tenantId: user.tenantId, role: "OWNER", isActive: true } }) <= 1) {
      return res.status(409).json({ success: false, message: "The last active organization owner cannot be removed" });
    }
    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: user.id } });
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "REMOVE",
          targetType: "User",
          targetId: user.id,
          details: JSON.stringify({ email: user.email, tenantId: user.tenantId }),
          ipAddress: req.ip,
        },
      });
    });
    res.json({ success: true, message: "User removed" });
  } catch (error) {
    if (isPrismaCode(error, "P2003")) return res.status(409).json({ success: false, message: "This user is referenced by existing records; suspend the account instead" });
    next(error);
  }
});

router.get("/tenants/:tenantId/customers", async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: req.params.tenantId }, select: { id: true } });
    if (!tenant) return res.status(404).json({ success: false, message: "Organization not found" });
    const customers = await prisma.customer.findMany({
      where: { tenantId: tenant.id },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: 500,
    });
    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
});

router.get("/tenants/:tenantId/permissions", async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: req.params.tenantId }, select: { id: true } });
    if (!tenant) return res.status(404).json({ success: false, message: "Organization not found" });
    const data = await prisma.rolePermission.findMany({ where: { tenantId: tenant.id }, orderBy: [{ role: "asc" }, { module: "asc" }, { action: "asc" }] });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.put("/tenants/:tenantId/permissions/:role/:module/:action", async (req, res, next) => {
  try {
    const parsed = z.object({
      role: z.enum(manageableRoles),
      module: z.enum(modules),
      action: z.enum(actions),
      granted: z.boolean(),
    }).safeParse({ ...req.params, granted: req.body?.granted });
    if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid role permission" });
    if (parsed.data.module === "projects") return res.status(403).json({ success: false, message: "Project visibility for employees must be approved by that organization's owner" });
    const tenant = await prisma.tenant.findUnique({ where: { id: req.params.tenantId }, select: { id: true } });
    if (!tenant) return res.status(404).json({ success: false, message: "Organization not found" });
    const { role, module, action, granted } = parsed.data;
    const permission = await prisma.$transaction(async (tx) => {
      const updated = await tx.rolePermission.upsert({
        where: { tenantId_role_module_action: { tenantId: tenant.id, role, module, action } },
        create: { tenantId: tenant.id, role, module, action, granted },
        update: { granted },
      });
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "SET_PERMISSION",
          targetType: "TenantRolePermission",
          targetId: updated.id,
          details: JSON.stringify({ tenantId: tenant.id, role, module, action, granted }),
          ipAddress: req.ip,
        },
      });
      return updated;
    });
    res.json({ success: true, data: permission });
  } catch (error) {
    next(error);
  }
});

router.delete("/tenants/:tenantId/permissions/:role/:module/:action", async (req, res, next) => {
  try {
    const parsed = z.object({
      role: z.enum(manageableRoles),
      module: z.enum(modules),
      action: z.enum(actions),
    }).safeParse(req.params);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid role permission" });
    if (parsed.data.module === "projects") return res.status(403).json({ success: false, message: "Project visibility for employees must be managed by that organization's owner" });
    const { role, module, action } = parsed.data;
    const existing = await prisma.rolePermission.findUnique({
      where: { tenantId_role_module_action: { tenantId: req.params.tenantId, role, module, action } },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ success: false, message: "Permission override not found" });
    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.delete({ where: { id: existing.id } });
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "RESET_PERMISSION",
          targetType: "TenantRolePermission",
          targetId: existing.id,
          details: JSON.stringify({ tenantId: req.params.tenantId, role, module, action }),
          ipAddress: req.ip,
        },
      });
    });
    res.json({ success: true, message: "Permission reset to the role default" });
  } catch (error) {
    next(error);
  }
});

router.get("/settings", async (_req, res, next) => {
  try {
    const settings = await getPlatformSettings();
    res.json({ success: true, data: { settings, integrations: await getIntegrationStatus(settings) } });
  } catch (error) {
    next(error);
  }
});

router.put("/settings", async (req, res, next) => {
  try {
    const parsed = z.object({
      publicRegistrationEnabled: z.boolean(),
      requireVerifiedFirebaseEmail: z.boolean(),
      sessionDurationDays: z.number().int().min(1).max(30),
      emailEnabled: z.boolean(),
      googleEnabled: z.boolean(),
      whatsappEnabled: z.boolean(),
      razorpayEnabled: z.boolean(),
      aiEnabled: z.boolean(),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid platform settings" });
    const settings: PlatformSettings = parsed.data;
    await prisma.$transaction(async (tx) => {
      await Promise.all(Object.entries(settings).map(([key, value]) =>
        tx.platformSetting.upsert({
          where: { key },
          create: { key, value: String(value), updatedBy: req.auth!.userId },
          update: { value: String(value), updatedBy: req.auth!.userId },
        }),
      ));
      await tx.platformAuditLog.create({
        data: {
          actorUserId: req.auth!.userId,
          action: "UPDATE_SETTINGS",
          targetType: "PlatformSettings",
          details: JSON.stringify({ keys: Object.keys(settings) }),
          ipAddress: req.ip,
        },
      });
    });
    res.json({ success: true, data: { settings, integrations: await getIntegrationStatus(settings) } });
  } catch (error) {
    next(error);
  }
});

router.get("/audit", async (_req, res, next) => {
  try {
    const data = await prisma.platformAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
