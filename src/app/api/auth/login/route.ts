import { assertSessionConfigured, startSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { AppError } from "@/server/errors";
import { ok, readBody, route } from "@/server/http";
import { authenticate } from "@/server/services/users";
import { loginInput } from "@/server/validation";

export const POST = route(async (req) => {
  assertSessionConfigured();
  const { email, password } = await readBody(req, loginInput);
  const user = await authenticate(await getDb(), email, password);
  if (!user) throw new AppError(401, "BAD_CREDENTIALS", "Wrong email or password");
  await startSession(user.id);
  return ok({ id: user.id, name: user.name, role: user.role });
});
