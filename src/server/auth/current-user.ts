import "server-only";
import { redirect } from "next/navigation";
import type { Actor } from "../actor";
import { getDb } from "../db/client";
import { unauthorized } from "../errors";
import { getActiveUser, hasAnyUser } from "../services/users";
import { getSessionUserId } from "./session";

/** The signed-in, still-active user, or null. Looks the user up every time so deactivation takes effect at once. */
export async function getActor(): Promise<Actor | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const user = await getActiveUser(await getDb(), userId);
  return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
}

/** For API routes: the actor, or a 401. */
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw unauthorized();
  return actor;
}

/** For pages: the actor, or a redirect to /setup (first run) or /login. */
export async function requirePageActor(): Promise<Actor> {
  const actor = await getActor();
  if (actor) return actor;
  redirect((await hasAnyUser(await getDb())) ? "/login" : "/setup");
}
