import { expect, test } from "bun:test";
import { daysIn, parseRange } from "../src/range.ts";

const today = "2026-01-15";
const range = (query: string) => parseRange(new URLSearchParams(query), today);

test("ready-made periods end today", () => {
  expect(range("")).toEqual({ from: "2026-01-12", to: today });
  expect(range("period=today")).toEqual({ from: today, to: today });
  expect(range("period=month")).toEqual({ from: "2026-01-01", to: today });
  expect(range("period=all").from < "2010-01-01").toBe(true);
});

test("custom dates may leave out either end", () => {
  const both = "from=2025-12-01&to=2025-12-31";
  expect(range(both)).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  expect(range("from=2026-01-02")).toEqual({ from: "2026-01-02", to: today });
  expect(range("to=2026-01-02").to).toBe("2026-01-02");
  const day = "2026-01-02";
  expect(range(`from=${day}&to=${day}`)).toEqual({ from: day, to: day });
});

test("an address that makes no sense is refused", () => {
  for (const query of [
    "period=year",
    "from=yesterday",
    "to=2026-02-30",
    "from=2026-01-09&to=2026-01-08",
  ]) {
    expect(() => range(query)).toThrow(RangeError);
  }
});

test("both ends of a range count", () => {
  expect(daysIn({ from: "2025-12-31", to: "2026-01-02" })).toEqual([
    "2025-12-31",
    "2026-01-01",
    "2026-01-02",
  ]);
});
