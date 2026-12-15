import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["admin", "manager", "staff"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** People who can sign in. */
export const users = pgTable("users", {
  id: id(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

/** People who appear on the roster. Optionally linked to a login so staff can see "my shifts". */
export const employees = pgTable("employees", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  position: varchar("position", { length: 80 }).notNull().default(""),
  color: varchar("color", { length: 7 }).notNull(),
  defaultStart: varchar("default_start", { length: 5 }).notNull().default("09:00"),
  defaultEnd: varchar("default_end", { length: 5 }).notNull().default("17:00"),
  userId: uuid("user_id").unique().references(() => users.id, { onDelete: "set null" }),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
});

/** A single shift. start/end are local "HH:MM"; end <= start means it runs past midnight. */
export const shifts = pgTable(
  "shifts",
  {
    id: id(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    start: varchar("start", { length: 5 }).notNull(),
    end: varchar("end", { length: 5 }).notNull(),
    note: varchar("note", { length: 200 }).notNull().default(""),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("shifts_date_idx").on(t.date), index("shifts_employee_date_idx").on(t.employeeId, t.date)],
);

/** Append-only record of every change: who did what, when. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 40 }).notNull(),
    entity: varchar("entity", { length: 20 }).notNull(),
    entityId: uuid("entity_id"),
    details: jsonb("details").notNull().default(sql`'{}'::jsonb`),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_at_idx").on(t.at)],
);

export const shiftRelations = relations(shifts, ({ one }) => ({
  employee: one(employees, { fields: [shifts.employeeId], references: [employees.id] }),
}));
export const auditRelations = relations(auditLog, ({ one }) => ({
  actor: one(users, { fields: [auditLog.actorId], references: [users.id] }),
}));

export type Role = (typeof roleEnum.enumValues)[number];
export type User = typeof users.$inferSelect;
export type Employee = typeof employees.$inferSelect;
export type Shift = typeof shifts.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
