import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { idParam, ok, readBody, route } from "@/server/http";
import { updateUser } from "@/server/services/users";
import { updateUserInput } from "@/server/validation";

export const PATCH = route(async (req, ctx: RouteContext<"/api/users/[id]">) => {
  const actor = await requireActor();
  const { id } = idParam.parse(await ctx.params);
  return ok(await updateUser(await getDb(), actor, id, await readBody(req, updateUserInput)));
});
