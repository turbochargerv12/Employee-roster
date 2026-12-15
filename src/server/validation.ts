import { z } from "zod";
import { DATE_RE, TIME_RE, isMonday } from "@/lib/time";

const name = z.string().trim().min(1, "Name is required").max(120);
const time = z.string().regex(TIME_RE, "Use HH:MM (24-hour)");
const date = z.string().regex(DATE_RE, "Use YYYY-MM-DD");
const monday = date.refine(isMonday, "Must be a Monday");
const password = z.string().min(8, "Password must be at least 8 characters").max(200);
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));
const role = z.enum(["admin", "manager", "staff"]);

export const loginInput = z.object({ email, password: z.string().min(1).max(200) });
export const setupInput = z.object({ name, email, password });

export const createUserInput = z.object({ name, email, password, role });
export const updateUserInput = z
  .object({ name, role, active: z.boolean(), password: password.optional() })
  .partial();

export const employeeInput = z.object({
  name,
  position: z.string().trim().max(80).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  defaultStart: time.default("09:00"),
  defaultEnd: time.default("17:00"),
  userId: z.uuid().nullable().default(null),
});
export const updateEmployeeInput = employeeInput.partial().extend({ archived: z.boolean().optional() });

export const shiftInput = z.object({
  employeeId: z.uuid(),
  date,
  start: time,
  end: time,
  note: z.string().trim().max(200).default(""),
});
export const updateShiftInput = shiftInput.partial();

export const weekQuery = z.object({ week: monday });
export const copyWeekInput = z.object({ from: monday, to: monday }).refine((v) => v.from !== v.to, {
  message: "Source and target weeks must differ",
});

export type EmployeeInput = z.infer<typeof employeeInput>;
export type ShiftInput = z.infer<typeof shiftInput>;
