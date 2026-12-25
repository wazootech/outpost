import { expect, test } from "bun:test";
import {
  addDays,
  dateIn,
  isDate,
  isTimeZone,
  weekStart,
} from "../src/dates.ts";

test("the date depends on the game's time zone", () => {
  const moment = new Date("2026-01-02T05:00:00Z");
  expect(dateIn("America/Los_Angeles", moment)).toBe("2026-01-01");
  expect(dateIn("UTC", moment)).toBe("2026-01-02");
  expect(dateIn("Asia/Tokyo", new Date("2026-01-02T16:00:00Z"))).toBe(
    "2026-01-03",
  );
});

test("only real dates and time zones are accepted", () => {
  expect(["2026-02-28", "2026-02-30", "2026-2-8", 5].map(isDate)).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect(isTimeZone("Europe/Paris")).toBe(true);
  expect(isTimeZone("Mars/Base")).toBe(false);
});

test("days and weeks cross months and years", () => {
  expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  expect(weekStart("2026-01-04")).toBe("2025-12-29");
  expect(weekStart("2026-01-05")).toBe("2026-01-05");
});
