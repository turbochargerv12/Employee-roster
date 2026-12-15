import { describe, expect, it } from "vitest";
import { addDays, isMonday, mondayOf, shiftHours, shiftsOverlap, weekDates } from "@/lib/time";

describe("dates", () => {
  it("finds the Monday of a week", () => {
    expect(mondayOf("2026-12-15")).toBe("2026-12-14"); // Tue → Mon
    expect(mondayOf("2026-12-20")).toBe("2026-12-14"); // Sun → Mon
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
    expect(isMonday("2026-12-14")).toBe(true);
    expect(isMonday("2026-12-15")).toBe(false);
  });
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekDates("2026-12-28").at(-1)).toBe("2027-01-03");
  });
});

describe("shifts", () => {
  it("counts hours including overnight shifts", () => {
    expect(shiftHours({ date: "2026-12-14", start: "09:00", end: "17:30" })).toBe(8.5);
    expect(shiftHours({ date: "2026-12-14", start: "22:00", end: "06:00" })).toBe(8);
  });
  it("detects overlaps, including across midnight", () => {
    const night = { date: "2026-12-14", start: "22:00", end: "06:00" };
    expect(shiftsOverlap(night, { date: "2026-12-15", start: "05:00", end: "09:00" })).toBe(true);
    expect(shiftsOverlap(night, { date: "2026-12-15", start: "06:00", end: "09:00" })).toBe(false); // back-to-back is fine
    expect(shiftsOverlap(night, { date: "2026-12-14", start: "12:00", end: "22:00" })).toBe(false);
  });
});
