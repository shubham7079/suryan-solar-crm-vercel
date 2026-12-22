import { config } from "dotenv";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

const serverRoot = resolve(process.cwd(), "../server/server");
config({ path: resolve(serverRoot, ".env") });

export default defineConfig({
  schema: resolve(serverRoot, "prisma/schema.prisma"),
  migrations: {
    path: resolve(serverRoot, "prisma/migrations"),
  },
  datasource: {
    // Client generation does not connect; API requests still require a real database URL.
    url: process.env.DATABASE_URL ?? "mysql://build:build@127.0.0.1:3306/build",
  },
});
