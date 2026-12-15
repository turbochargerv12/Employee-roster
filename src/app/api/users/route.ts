import { requireActor } from "@/server/auth/current-user";
import { getDb } from "@/server/db/client";
import { ok, readBody, route } from "@/server/http";
import { createUser, listUsers } from "@/server/services/users";
import { createUserInput } from "@/server/validation";

export const GET = route(async () => {
  const actor = await requireActor();
  return ok(await listUsers(await getDb(), actor));
});

export const POST = route(async (req) => {
  const actor = await requireActor();
  return ok(await createUser(await getDb(), actor, await readBody(req, createUserInput)), 201);
});
