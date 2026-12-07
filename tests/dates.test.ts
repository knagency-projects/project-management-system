import { describe, expect, it } from "vitest";
import { addWorkingDays, workingDaysUsed, standardTargets, watDate, workingDaysUntil } from "../lib/dates";

describe("working-day clock", () => {
  it("counts from day zero, skipping weekends", () => {
    // Mon 23 Nov 2026 deposit: day 14 is Fri 11 Dec, day 21 is Tue 22 Dec
    expect(addWorkingDays("2026-11-23", 14)).toBe("2026-12-11");
    expect(addWorkingDays("2026-11-23", 21)).toBe("2026-12-22");
  });
  it("a Friday deposit starts counting on Monday", () => {
    expect(addWorkingDays("2026-12-04", 1)).toBe("2026-12-07");
  });
  it("a Saturday deposit still counts Monday as day one", () => {
    expect(addWorkingDays("2026-12-05", 1)).toBe("2026-12-07");
  });
  it("days used", () => {
    expect(workingDaysUsed("2026-11-23", "2026-12-07")).toBe(10);
    expect(workingDaysUsed("2026-11-23", "2026-11-23")).toBe(0);
  });
  it("uses the WAT date for a late-night UTC deposit", () => {
    // 23:30 UTC on Sun 6 Dec is 00:30 WAT on Mon 7 Dec
    expect(watDate("2026-12-06T23:30:00Z")).toBe("2026-12-07");
    expect(standardTargets("2026-12-06T23:30:00Z").preferred).toBe("2026-12-25");
  });
  it("days until a date", () => {
    expect(workingDaysUntil("2026-12-07", "2026-12-10")).toBe(3);
    expect(workingDaysUntil("2026-12-07", "2026-12-04")).toBe(-1);
  });
});
