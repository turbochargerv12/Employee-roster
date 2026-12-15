import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, route } from "@/server/http";
import { listAudit } from "@/server/services/audit";

/** GET /api/audit?limit=100&before=<ISO timestamp> */
export const GET = route(async (req) => {
  const actor = await requireActor();
  const p = req.nextUrl.searchParams;
  return ok(await listAudit(await getDb(), actor, { limit: Number(p.get("limit")) || undefined, before: p.get("before") ?? undefined }));
});
