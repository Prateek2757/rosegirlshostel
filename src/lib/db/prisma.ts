import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/src/generated/prisma/client";

const globalDb = globalThis as unknown as { dbV2?: PrismaClient };

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Database connection is not configured. Add DATABASE_URL and DIRECT_URL to .env and run Prisma migrations.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DatabaseNotConfiguredError();
  }
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: Number(process.env.PG_POOL_MAX ?? 3),
    }),
  });
}

export function getDb(): PrismaClient {
  if (!globalDb.dbV2) {
    globalDb.dbV2 = createClient();
  }
  return globalDb.dbV2;
}

/** Lazy proxy so importing `db` during Next.js static build does not crash before `.env` is configured. */
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getDb();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

