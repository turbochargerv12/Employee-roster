import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { idParam, ok, readBody, route } from "@/server/http";
import { updateEmployee } from "@/server/services/employees";
import { updateEmployeeInput } from "@/server/validation";
import { today } from "@/lib/time";

export const PATCH = route(async (req, ctx: RouteContext<"/api/employees/[id]">) => {
  const actor = await requireActor();
  const { id } = idParam.parse(await ctx.params);
  const input = await readBody(req, updateEmployeeInput);
  return ok(await updateEmployee(await getDb(), actor, id, input, today()));
});
