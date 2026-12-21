import { prisma } from "../lib/prisma.js";
import type { UserRole } from "../generated/prisma/client.js";

export async function canViewProjects(tenantId: string, role: string): Promise<boolean> {
  if (role === "OWNER" || role === "PROJECT_MANAGER") return true;
  const permission = await prisma.rolePermission.findUnique({
    where: { tenantId_role_module_action: { tenantId, role: role as UserRole, module: "projects", action: "view" } },
    select: { granted: true },
  });
  return permission?.granted === true;
}

export function canManageProjects(role: string): boolean {
  return role === "OWNER" || role === "PROJECT_MANAGER";
}

export function hideProjectFinancials<T extends { budget?: unknown; actualCost?: unknown; expenses?: unknown }>(project: T) {
  const { budget, actualCost, expenses, ...visibleProject } = project;
  void budget;
  void actualCost;
  void expenses;
  return visibleProject;
}

export function projectForViewer<T extends { budget?: unknown; actualCost?: unknown; expenses?: unknown }>(
  project: T | null,
  role: string,
  hasProjectAccess: boolean,
) {
  if (!project || !hasProjectAccess) return null;
  return canManageProjects(role) ? project : hideProjectFinancials(project);
}
