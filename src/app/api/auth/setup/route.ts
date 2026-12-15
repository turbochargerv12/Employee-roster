import { assertSessionConfigured, startSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { ok, readBody, route } from "@/server/http";
import { setupFirstAdmin } from "@/server/services/users";
import { setupInput } from "@/server/validation";

/** First run only: creates the initial admin account and signs them in. */
export const POST = route(async (req) => {
  assertSessionConfigured();
  const user = await setupFirstAdmin(await getDb(), await readBody(req, setupInput));
  await startSession(user.id);
  return ok(user, 201);
});
