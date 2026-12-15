import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { idParam, noContent, ok, readBody, route } from "@/server/http";
import { deleteShift, updateShift } from "@/server/services/shifts";
import { updateShiftInput } from "@/server/validation";

export const PATCH = route(async (req, ctx: RouteContext<"/api/shifts/[id]">) => {
  const actor = await requireActor();
  const { id } = idParam.parse(await ctx.params);
  return ok(await updateShift(await getDb(), actor, id, await readBody(req, updateShiftInput)));
});

export const DELETE = route(async (_req, ctx: RouteContext<"/api/shifts/[id]">) => {
  const actor = await requireActor();
  const { id } = idParam.parse(await ctx.params);
  await deleteShift(await getDb(), actor, id);
  return noContent();
});
