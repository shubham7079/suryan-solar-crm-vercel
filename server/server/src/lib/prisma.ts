
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";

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
  connectionLimit: 20,
  allowPublicKeyRetrieval: isLoopbackDatabase,
});

export const prisma = new PrismaClient({ adapter });
