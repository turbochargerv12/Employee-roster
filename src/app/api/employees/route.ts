import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, readBody, route } from "@/server/http";
import { createEmployee, listEmployees } from "@/server/services/employees";
import { employeeInput } from "@/server/validation";

/** GET /api/employees?archived=1 to include archived employees. */
export const GET = route(async (req) => {
  const actor = await requireActor();
  const includeArchived = req.nextUrl.searchParams.get("archived") === "1";
  return ok(await listEmployees(await getDb(), actor, { includeArchived }));
});

export const POST = route(async (req) => {
  const actor = await requireActor();
  return ok(await createEmployee(await getDb(), actor, await readBody(req, employeeInput)), 201);
});
