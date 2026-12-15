import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, readQuery, route } from "@/server/http";
import { getRosterWeek } from "@/server/services/shifts";
import { weekQuery } from "@/server/validation";

/** GET /api/roster?week=YYYY-MM-DD (a Monday) */
export const GET = route(async (req) => {
  const actor = await requireActor();
  const { week } = readQuery(req, weekQuery);
  return ok(await getRosterWeek(await getDb(), actor, week));
});
