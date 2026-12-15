import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, readBody, route } from "@/server/http";
import { createShift } from "@/server/services/shifts";
import { shiftInput } from "@/server/validation";

export const POST = route(async (req) => {
  const actor = await requireActor();
  return ok(await createShift(await getDb(), actor, await readBody(req, shiftInput)), 201);
});
