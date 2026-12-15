import bcrypt from "bcryptjs";
import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import { assertCan, type Actor } from "../actor";
import { users, type User } from "../db/schema";
import type { Database } from "../db/types";
import { badRequest, conflict, isUniqueViolation, notFound } from "../errors";
import type { createUserInput, setupInput, updateUserInput } from "../validation";
import { recordAudit } from "./audit";

const BCRYPT_COST = 12;
// Compared against when the email doesn't exist, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_COST);

export type PublicUser = Omit<User, "passwordHash">;
const publicColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  active: users.active,
  createdAt: users.createdAt,
};

export async function hasAnyUser(db: Database): Promise<boolean> {
  const [{ n }] = await db.select({ n: count() }).from(users);
  return n > 0;
}

export async function getActiveUser(db: Database, id: string): Promise<PublicUser | null> {
  const [u] = await db
    .select(publicColumns)
    .from(users)
    .where(and(eq(users.id, id), eq(users.active, true)));
  return u ?? null;
}

/** Returns the user if the email/password match an active account. */
export async function authenticate(db: Database, email: string, password: string): Promise<PublicUser | null> {
  const [u] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok || !u.active) return null;
  const { passwordHash: _omit, ...rest } = u;
  void _omit;
  return rest;
}

/** Creates the first admin. Only works while there are no users at all. */
export async function setupFirstAdmin(db: Database, input: z.infer<typeof setupInput>): Promise<PublicUser> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(727001)`); // serialise concurrent setups
    if (await hasAnyUser(tx)) throw conflict("Setup has already been completed");
    const [u] = await tx
      .insert(users)
      .values({ ...input, passwordHash: await bcrypt.hash(input.password, BCRYPT_COST), role: "admin" })
      .returning(publicColumns);
    await recordAudit(tx, { ...u }, "setup", "user", u.id, { email: u.email });
    return u;
  });
}

export async function listUsers(db: Database, actor: Actor): Promise<PublicUser[]> {
  assertCan(actor, "users:manage");
  return db.select(publicColumns).from(users).orderBy(asc(users.name));
}

export async function createUser(
  db: Database,
  actor: Actor,
  input: z.infer<typeof createUserInput>,
): Promise<PublicUser> {
  assertCan(actor, "users:manage");
  try {
    return await db.transaction(async (tx) => {
      const { password, ...rest } = input;
      const [u] = await tx
        .insert(users)
        .values({ ...rest, passwordHash: await bcrypt.hash(password, BCRYPT_COST) })
        .returning(publicColumns);
      await recordAudit(tx, actor, "create", "user", u.id, { email: u.email, role: u.role });
      return u;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict("A user with that email already exists");
    throw err;
  }
}

export async function updateUser(
  db: Database,
  actor: Actor,
  id: string,
  input: z.infer<typeof updateUserInput>,
): Promise<PublicUser> {
  assertCan(actor, "users:manage");
  return db.transaction(async (tx) => {
    const [existing] = await tx.select(publicColumns).from(users).where(eq(users.id, id)).for("update");
    if (!existing) throw notFound("User");

    const losesAdmin =
      existing.role === "admin" && existing.active && (input.active === false || (input.role && input.role !== "admin"));
    if (losesAdmin) {
      if (id === actor.id) throw badRequest("You can't remove your own admin access");
      const [{ n }] = await tx
        .select({ n: count() })
        .from(users)
        .where(and(eq(users.role, "admin"), eq(users.active, true), ne(users.id, id)));
      if (n === 0) throw badRequest("There must be at least one active admin");
    }

    const { password, ...rest } = input;
    const [u] = await tx
      .update(users)
      .set({ ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, BCRYPT_COST) } : {}) })
      .where(eq(users.id, id))
      .returning(publicColumns);
    await recordAudit(tx, actor, "update", "user", id, { ...rest, passwordChanged: !!password });
    return u;
  });
}
