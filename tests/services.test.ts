import { beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/server/actor";
import { connectPglite } from "@/server/db/connect";
import type { Database } from "@/server/db/types";
import { AppError } from "@/server/errors";
import { listAudit } from "@/server/services/audit";
import { createEmployee, updateEmployee } from "@/server/services/employees";
import { copyWeek, createShift, deleteShift, getRosterWeek, updateShift } from "@/server/services/shifts";
import { authenticate, createUser, setupFirstAdmin, updateUser } from "@/server/services/users";

const MON = "2026-12-14";
let db: Database;
let admin: Actor;
let staff: Actor;

const emp = (name: string) => ({ name, position: "", color: "#2563eb", defaultStart: "09:00", defaultEnd: "17:00", userId: null });
const shift = (employeeId: string, date: string, start: string, end: string) => ({ employeeId, date, start, end, note: "" });
const code = (p: Promise<unknown>) => p.then(() => "ok", (e: AppError) => e.code ?? String(e));

beforeEach(async () => {
  db = await connectPglite(); // fresh in-memory Postgres per test
  admin = await setupFirstAdmin(db, { name: "Ada", email: "ada@example.com", password: "password123" });
  staff = await createUser(db, admin, { name: "Sam", email: "sam@example.com", password: "password123", role: "staff" });
});

describe("users and auth", () => {
  it("only allows setup once", async () => {
    expect(await code(setupFirstAdmin(db, { name: "X", email: "x@example.com", password: "password123" }))).toBe("CONFLICT");
  });
  it("authenticates case-insensitively and rejects bad passwords and inactive users", async () => {
    expect((await authenticate(db, "ADA@example.com", "password123"))?.id).toBe(admin.id);
    expect(await authenticate(db, "ada@example.com", "wrong")).toBeNull();
    await updateUser(db, admin, staff.id, { active: false });
    expect(await authenticate(db, "sam@example.com", "password123")).toBeNull();
  });
  it("never leaves the system without an active admin", async () => {
    expect(await code(updateUser(db, admin, admin.id, { role: "staff" }))).toBe("BAD_REQUEST");
  });
  it("rejects duplicate emails", async () => {
    expect(await code(createUser(db, admin, { name: "Dup", email: "sam@example.com", password: "password123", role: "staff" }))).toBe("CONFLICT");
  });
});

describe("permissions", () => {
  it("lets staff read the roster but not change it", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    expect((await getRosterWeek(db, staff, MON)).employees).toHaveLength(1);
    expect(await code(createShift(db, staff, shift(e.id, MON, "09:00", "17:00")))).toBe("FORBIDDEN");
    expect(await code(createEmployee(db, staff, emp("Bob")))).toBe("FORBIDDEN");
    expect(await code(listAudit(db, staff))).toBe("FORBIDDEN");
  });
});

describe("shifts", () => {
  it("rejects overlapping shifts for the same person, including overnight", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    await createShift(db, admin, shift(e.id, MON, "22:00", "06:00"));
    expect(await code(createShift(db, admin, shift(e.id, "2026-12-15", "05:00", "09:00")))).toBe("CONFLICT");
    expect(await code(createShift(db, admin, shift(e.id, "2026-12-15", "06:00", "09:00")))).toBe("ok");
  });
  it("lets a shift be edited without clashing with itself", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    const s = await createShift(db, admin, shift(e.id, MON, "09:00", "17:00"));
    expect((await updateShift(db, admin, s.id, { end: "18:00" })).end).toBe("18:00");
  });
  it("copies a week, skipping clashes", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    await createShift(db, admin, shift(e.id, MON, "09:00", "17:00"));
    await createShift(db, admin, shift(e.id, "2026-12-16", "09:00", "17:00"));
    await createShift(db, admin, shift(e.id, "2026-12-21", "10:00", "12:00")); // clashes with the copied Monday
    expect(await copyWeek(db, admin, MON, "2026-12-21")).toEqual({ copied: 1, skipped: 1 });
    expect((await getRosterWeek(db, admin, "2026-12-21")).shifts).toHaveLength(2);
  });
  it("archiving removes future shifts but keeps the past, and keeps them visible in that past week", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    await createShift(db, admin, shift(e.id, MON, "09:00", "17:00"));
    await createShift(db, admin, shift(e.id, "2026-12-21", "09:00", "17:00"));
    await updateEmployee(db, admin, e.id, { archived: true }, "2026-12-20");
    expect((await getRosterWeek(db, admin, MON)).employees.map((x) => x.name)).toEqual(["Alice"]);
    expect((await getRosterWeek(db, admin, "2026-12-21")).shifts).toHaveLength(0);
    expect(await code(createShift(db, admin, shift(e.id, "2026-12-22", "09:00", "17:00")))).toBe("BAD_REQUEST");
  });
  it("records every change in the audit log", async () => {
    const e = await createEmployee(db, admin, emp("Alice"));
    const s = await createShift(db, admin, shift(e.id, MON, "09:00", "17:00"));
    await deleteShift(db, admin, s.id);
    const actions = (await listAudit(db, admin)).map((a) => `${a.action}:${a.entity}`);
    expect(actions).toEqual(expect.arrayContaining(["setup:user", "create:employee", "create:shift", "delete:shift"]));
  });
});
