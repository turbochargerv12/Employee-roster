import { and, asc, between, eq, inArray, ne, or } from "drizzle-orm";
import type { z } from "zod";
import { addDays, shiftsOverlap, weekDates } from "@/lib/time";
import { assertCan, type Actor } from "../actor";
import { employees, shifts, type Employee, type Shift } from "../db/schema";
import type { Database } from "../db/types";
import { badRequest, conflict, notFound } from "../errors";
import type { ShiftInput, updateShiftInput } from "../validation";
import { recordAudit } from "./audit";

export interface RosterWeek {
  week: string;
  employees: Employee[];
  shifts: Shift[];
}

/** Everything needed to draw one week: active employees (plus archived ones who worked that week) and their shifts. */
export async function getRosterWeek(db: Database, actor: Actor, monday: string): Promise<RosterWeek> {
  assertCan(actor, "roster:read");
  const sunday = addDays(monday, 6);
  const weekShifts = await db
    .select()
    .from(shifts)
    .where(between(shifts.date, monday, sunday))
    .orderBy(asc(shifts.date), asc(shifts.start));
  const workedIds = [...new Set(weekShifts.map((s) => s.employeeId))];
  const people = await db
    .select()
    .from(employees)
    .where(workedIds.length ? or(eq(employees.archived, false), inArray(employees.id, workedIds)) : eq(employees.archived, false))
    .orderBy(asc(employees.name));
  return { week: monday, employees: people, shifts: weekShifts };
}

/** Throws if the employee already has a shift overlapping this one (including overnight shifts). */
async function assertNoOverlap(db: Database, s: ShiftInput, excludeId?: string) {
  const nearby = await db
    .select()
    .from(shifts)
    .where(
      and(
        eq(shifts.employeeId, s.employeeId),
        between(shifts.date, addDays(s.date, -1), addDays(s.date, 1)),
        excludeId ? ne(shifts.id, excludeId) : undefined,
      ),
    );
  const clash = nearby.find((other) => shiftsOverlap(s, other));
  if (clash) throw conflict(`Overlaps an existing shift on ${clash.date} (${clash.start}–${clash.end})`);
}

async function assertActiveEmployee(db: Database, employeeId: string) {
  const [e] = await db.select().from(employees).where(eq(employees.id, employeeId));
  if (!e) throw notFound("Employee");
  if (e.archived) throw badRequest(`${e.name} is archived; restore them before adding shifts`);
}

export async function createShift(db: Database, actor: Actor, input: ShiftInput): Promise<Shift> {
  assertCan(actor, "roster:write");
  return db.transaction(async (tx) => {
    await assertActiveEmployee(tx, input.employeeId);
    await assertNoOverlap(tx, input);
    const [s] = await tx.insert(shifts).values(input).returning();
    await recordAudit(tx, actor, "create", "shift", s.id, input);
    return s;
  });
}

export async function updateShift(
  db: Database,
  actor: Actor,
  id: string,
  input: z.infer<typeof updateShiftInput>,
): Promise<Shift> {
  assertCan(actor, "roster:write");
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(shifts).where(eq(shifts.id, id)).for("update");
    if (!before) throw notFound("Shift");
    const next = { ...before, ...input };
    if (input.employeeId && input.employeeId !== before.employeeId) await assertActiveEmployee(tx, input.employeeId);
    await assertNoOverlap(tx, next, id);
    const [s] = await tx
      .update(shifts)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(shifts.id, id))
      .returning();
    await recordAudit(tx, actor, "update", "shift", id, {
      before: { employeeId: before.employeeId, date: before.date, start: before.start, end: before.end, note: before.note },
      after: input,
    });
    return s;
  });
}

export async function deleteShift(db: Database, actor: Actor, id: string): Promise<void> {
  assertCan(actor, "roster:write");
  await db.transaction(async (tx) => {
    const [s] = await tx.delete(shifts).where(eq(shifts.id, id)).returning();
    if (!s) throw notFound("Shift");
    await recordAudit(tx, actor, "delete", "shift", id, {
      employeeId: s.employeeId,
      date: s.date,
      start: s.start,
      end: s.end,
    });
  });
}

/** Copies every shift from one week to another, skipping archived employees and anything that would overlap. */
export async function copyWeek(
  db: Database,
  actor: Actor,
  from: string,
  to: string,
): Promise<{ copied: number; skipped: number }> {
  assertCan(actor, "roster:write");
  return db.transaction(async (tx) => {
    const fromDates = weekDates(from);
    const toDates = weekDates(to);
    const source = await tx
      .select({ shift: shifts, archived: employees.archived })
      .from(shifts)
      .innerJoin(employees, eq(employees.id, shifts.employeeId))
      .where(between(shifts.date, from, fromDates[6]));
    // Existing shifts around the target week, to check overlaps against (grows as we copy).
    const existing: ShiftInput[] = await tx
      .select()
      .from(shifts)
      .where(between(shifts.date, addDays(to, -1), addDays(to, 7)));

    const toInsert: ShiftInput[] = [];
    let skipped = 0;
    for (const { shift, archived } of source) {
      const candidate: ShiftInput = {
        employeeId: shift.employeeId,
        date: toDates[fromDates.indexOf(shift.date)],
        start: shift.start,
        end: shift.end,
        note: shift.note,
      };
      const clash = existing.some((e) => e.employeeId === candidate.employeeId && shiftsOverlap(e, candidate));
      if (archived || clash) {
        skipped++;
        continue;
      }
      toInsert.push(candidate);
      existing.push(candidate);
    }
    if (toInsert.length) await tx.insert(shifts).values(toInsert);
    await recordAudit(tx, actor, "copy_week", "roster", null, { from, to, copied: toInsert.length, skipped });
    return { copied: toInsert.length, skipped };
  });
}
