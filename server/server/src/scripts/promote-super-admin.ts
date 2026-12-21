import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { prisma } from "../lib/prisma.js";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const email = option("--email")?.trim().toLowerCase();
  const tenantSlug = option("--tenant")?.trim().toLowerCase();
  if (!email || !tenantSlug) {
    throw new Error("Usage: npm run superadmin:promote -- --email user@example.com --tenant workspace-slug");
  }
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("Run this promotion command from an interactive terminal");
  }

  const user = await prisma.user.findFirst({
    where: { email, tenant: { slug: tenantSlug } },
    select: { id: true, name: true, email: true, role: true, isActive: true, tenant: { select: { name: true, slug: true } } },
  });
  if (!user) throw new Error("No matching account exists in that workspace");
  if (!user.isActive) throw new Error("Activate the account before promoting it");
  if (user.role === "SUPER_ADMIN") {
    console.log(`${user.email} is already a Super Admin.`);
    return;
  }

  console.log(`Account: ${user.name} <${user.email}>`);
  console.log(`Workspace: ${user.tenant.name} (${user.tenant.slug})`);
  console.log(`Current role: ${user.role}`);
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const confirmation = await terminal.question(`Type PROMOTE ${user.email} to grant global Super Admin access: `);
    if (confirmation !== `PROMOTE ${user.email}`) throw new Error("Promotion cancelled");
  } finally {
    terminal.close();
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
    await tx.platformAuditLog.create({
      data: {
        actorUserId: user.id,
        action: "BOOTSTRAP_SUPER_ADMIN",
        targetType: "User",
        targetId: user.id,
        details: JSON.stringify({ email: user.email, tenantSlug: user.tenant.slug }),
      },
    });
  });
  console.log(`Promoted ${user.email}. Sign out and sign back in to open the platform console.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Super Admin promotion failed");
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
