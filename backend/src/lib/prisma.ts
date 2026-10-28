/**
 * Prisma client singleton.
 *
 * In development, we attach the client to the global object to avoid
 * creating multiple connections during hot-reloads (nodemon / ts-node).
 * In production there is no hot-reload, so a plain module-level constant
 * is sufficient.
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env["NODE_ENV"] === "development"
        ? ["query", "warn", "error"]
        : ["warn", "error"],
  });

if (process.env["NODE_ENV"] !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
