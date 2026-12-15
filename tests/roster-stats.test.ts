import { describe, expect, it } from "vitest";
import type { Employee } from "@/lib/api-client";
import { pctChange, positionBreakdown, toCsv, weekStats } from "@/lib/roster-stats";

const emp = (id: string, position = "", archived = false): Employee => ({
  id, name: id, position, color: "#000000", defaultStart: "09:00", defaultEnd: "17:00", userId: null, archived,
});
const shift = (employeeId: string, date: string, start: string, end: string) => ({ id: `${employeeId}${date}${start}`, employeeId, date, start, end, note: "" });

describe("weekStats", () => {
  it("totals hours by day and person, flags overtime and empty days", () => {
    const s = weekStats({
      week: "2026-12-14",
      employees: [emp("a"), emp("b"), emp("c")],
      shifts: [
        ...["14", "15", "16", "17", "18"].map((d) => shift("a", `2026-12-${d}`, "08:00", "17:00")), // 45h
        shift("b", "2026-12-18", "22:00", "06:00"), // overnight, counted on Fri
      ],
    });
    expect(s.hours).toBe(53);
    expect(s.hoursByDay).toEqual([9, 9, 9, 9, 17, 0, 0]);
    expect(s.scheduledEmployees).toBe(2);
    expect(s.avgHours).toBe(26.5);
    expect(s.overtime.map((o) => o.employee.id)).toEqual(["a"]);
    expect(s.emptyDays).toEqual(["2026-12-19", "2026-12-20"]);
  });
});

describe("helpers", () => {
  it("pctChange", () => {
    expect(pctChange(110, 100)).toBeCloseTo(10);
    expect(pctChange(5, 0)).toBeNull();
  });
  it("positionBreakdown folds extras into Other and ignores archived", () => {
    const list = ["A", "A", "B", "C", "D", ""].map((p, i) => emp(String(i), p)).concat(emp("x", "A", true));
    expect(positionBreakdown(list, 3)).toEqual([
      { label: "A", count: 2 },
      { label: "B", count: 1 },
      { label: "Other", count: 3 },
    ]);
  });
  it("toCsv escapes quotes and commas and neutralises formulas", () => {
    expect(toCsv([["a,b", 'say "hi"', "=SUM(A1)", 3]])).toBe(`"a,b","say ""hi""",'=SUM(A1),3`);
  });
});
