import { and, asc, eq, gte } from "drizzle-orm";
import type { z } from "zod";
import { assertCan, type Actor } from "../actor";
import { employees, shifts, users, type Employee } from "../db/schema";
import type { Database } from "../db/types";
import { badRequest, conflict, isUniqueViolation, notFound } from "../errors";
import type { EmployeeInput, updateEmployeeInput } from "../validation";
import { recordAudit } from "./audit";

export async function listEmployees(
  db: Database,
  actor: Actor,
  opts: { includeArchived?: boolean } = {},
): Promise<Employee[]> {
  assertCan(actor, "roster:read");
  return db
    .select()
    .from(employees)
    .where(opts.includeArchived ? undefined : eq(employees.archived, false))
    .orderBy(asc(employees.name));
}

async function assertLinkableUser(db: Database, userId: string | null | undefined) {
  if (!userId) return;
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  if (!u) throw badRequest("Linked login does not exist");
}

export async function createEmployee(db: Database, actor: Actor, input: EmployeeInput): Promise<Employee> {
  assertCan(actor, "employees:write");
  await assertLinkableUser(db, input.userId);
  try {
    return await db.transaction(async (tx) => {
      const [e] = await tx.insert(employees).values(input).returning();
      await recordAudit(tx, actor, "create", "employee", e.id, { name: e.name });
      return e;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict("That login is already linked to another employee");
    throw err;
  }
}

/**
 * Updates an employee. Archiving (archived: true) hides them from the roster and
 * deletes their shifts from `today` onward; past shifts are kept for records.
 */
export async function updateEmployee(
  db: Database,
  actor: Actor,
  id: string,
  input: z.infer<typeof updateEmployeeInput>,
  today: string,
): Promise<Employee> {
  assertCan(actor, "employees:write");
  await assertLinkableUser(db, input.userId);
  try {
    return await db.transaction(async (tx) => {
      const [before] = await tx.select().from(employees).where(eq(employees.id, id)).for("update");
      if (!before) throw notFound("Employee");
      const [e] = await tx.update(employees).set(input).where(eq(employees.id, id)).returning();

      let removedShifts = 0;
      if (input.archived && !before.archived) {
        const removed = await tx
          .delete(shifts)
          .where(and(eq(shifts.employeeId, id), gte(shifts.date, today)))
          .returning({ id: shifts.id });
        removedShifts = removed.length;
      }
      const action = input.archived === true && !before.archived ? "archive" : input.archived === false && before.archived ? "restore" : "update";
      await recordAudit(tx, actor, action, "employee", id, { ...input, ...(removedShifts ? { removedShifts } : {}) });
      return e;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict("That login is already linked to another employee");
    throw err;
  }
}
