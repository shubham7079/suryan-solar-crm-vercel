
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";

let client: PrismaClient | undefined;

function getClient(): PrismaClient {
  if (client) {
    return client;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing from the .env file");
  }

  const url = new URL(databaseUrl);
  const databaseHost = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLoopbackDatabase =
    databaseHost === "localhost" || databaseHost === "127.0.0.1" || databaseHost === "::1";

  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: process.env.VERCEL ? 5 : 20,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    allowPublicKeyRetrieval: isLoopbackDatabase,
  });

  client = new PrismaClient({ adapter });
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const instance = getClient();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
