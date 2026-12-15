import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, readBody, route } from "@/server/http";
import { copyWeek } from "@/server/services/shifts";
import { copyWeekInput } from "@/server/validation";

export const POST = route(async (req) => {
  const actor = await requireActor();
  const { from, to } = await readBody(req, copyWeekInput);
  return ok(await copyWeek(await getDb(), actor, from, to));
});
