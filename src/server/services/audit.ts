import { desc, eq, lt } from "drizzle-orm";
import type { Actor } from "../actor";
import { assertCan } from "../actor";
import { auditLog, users } from "../db/schema";
import { badRequest } from "../errors";
import type { Database } from "../db/types";

export async function recordAudit(
  db: Database,
  actor: Actor | null,
  action: string,
  entity: "user" | "employee" | "shift" | "roster",
  entityId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  await db.insert(auditLog).values({ actorId: actor?.id ?? null, action, entity, entityId, details });
}

export async function listAudit(db: Database, actor: Actor, opts: { limit?: number; before?: string } = {}) {
  assertCan(actor, "audit:read");
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
  const before = opts.before ? new Date(opts.before) : null;
  if (before && Number.isNaN(before.getTime())) throw badRequest("before must be an ISO timestamp");
  return db
    .select({
      id: auditLog.id,
      at: auditLog.at,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      details: auditLog.details,
      actorName: users.name,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .where(before ? lt(auditLog.at, before) : undefined)
    .orderBy(desc(auditLog.at))
    .limit(limit);
}
