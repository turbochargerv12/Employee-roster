// Pure summaries of a roster week, for the dashboard and CSV export.
import type { Employee, RosterWeek } from "./api-client";
import { shiftHours, weekDates } from "./time";

export const OVERTIME_HOURS = 40;

export interface WeekStats {
  activeEmployees: number;
  scheduledEmployees: number;
  shifts: number;
  hours: number;
  avgHours: number; // per scheduled employee
  hoursByDay: number[]; // Mon..Sun
  hoursByEmployee: { employee: Employee; hours: number }[]; // most hours first
  overtime: { employee: Employee; hours: number }[];
  emptyDays: string[]; // dates with no shifts
}

export function weekStats(w: RosterWeek): WeekStats {
  const dates = weekDates(w.week);
  const byEmp = new Map<string, number>();
  const hoursByDay = dates.map(() => 0);
  let hours = 0;
  for (const s of w.shifts) {
    const h = shiftHours(s);
    hours += h;
    hoursByDay[dates.indexOf(s.date)] += h;
    byEmp.set(s.employeeId, (byEmp.get(s.employeeId) ?? 0) + h);
  }
  const hoursByEmployee = w.employees
    .filter((e) => byEmp.has(e.id))
    .map((employee) => ({ employee, hours: byEmp.get(employee.id)! }))
    .sort((a, b) => b.hours - a.hours);
  return {
    activeEmployees: w.employees.filter((e) => !e.archived).length,
    scheduledEmployees: byEmp.size,
    shifts: w.shifts.length,
    hours,
    avgHours: byEmp.size ? hours / byEmp.size : 0,
    hoursByDay,
    hoursByEmployee,
    overtime: hoursByEmployee.filter((x) => x.hours > OVERTIME_HOURS),
    emptyDays: dates.filter((_, i) => hoursByDay[i] === 0),
  };
}

/** Percent change, or null when there's nothing to compare against. */
export function pctChange(now: number, before: number): number | null {
  return before === 0 ? null : ((now - before) / before) * 100;
}

/** Headcount by position, biggest first; anything past `max` slices folds into "Other". */
export function positionBreakdown(employees: Employee[], max = 6): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of employees.filter((x) => !x.archived)) {
    const label = e.position.trim() || "No position";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const sorted = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  if (sorted.length <= max) return sorted;
  const other = sorted.slice(max - 1).reduce((n, x) => n + x.count, 0);
  return [...sorted.slice(0, max - 1), { label: "Other", count: other }];
}

/** RFC 4180 CSV. Cells starting with = + - @ are prefixed with ' so spreadsheets don't run them as formulas. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
