import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import type { Prisma } from "@/src/generated/prisma/client";

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "tokenhash",
  "secret",
  "otp",
  "cookie",
  "authorization",
  "service_role_key",
]);

function sanitizeMetadata(input: unknown): Prisma.InputJsonValue {
  if (input === null || input === undefined) return {};
  if (typeof input === "string" || typeof input === "number" || typeof input === "boolean") {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeMetadata(item));
  }
  if (typeof input === "object") {
    const out: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, val] of Object.entries(input)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeMetadata(val);
      }
    }
    return out;
  }
  return String(input);
}

export async function recordAuditLog(params: {
  branchId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  if (!isDatabaseConfigured()) return;
  try {
    await db.auditLog.create({
      data: {
        branchId: params.branchId ?? null,
        actorId: params.actorId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: sanitizeMetadata(params.metadata ?? {}),
      },
    });
  } catch (err) {
    console.error("[audit_log_error]", err);
  }
}

