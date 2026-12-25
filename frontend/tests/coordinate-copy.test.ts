import { describe, expect, test } from "bun:test";
import {
  formatCoordinatePair,
  formatIcrsSexagesimalPair,
} from "../src/lib/coordinates.ts";

describe("Coordinate clipboard formats", () => {
  test("ICRS decimal degrees", () => {
    expect(formatCoordinatePair(12.345678, -20.123456)).toBe(
      "12.345678 -20.123456",
    );
  });

  test("ICRS sexagesimal", () => {
    expect(formatIcrsSexagesimalPair(12.345678, -20.123456)).toBe(
      "00:49:22.96 -20:07:24.4",
    );
  });

  test("positive declination", () => {
    expect(formatIcrsSexagesimalPair(180, 45)).toBe("12:00:00.00 +45:00:00.0");
  });

  test("negative zero", () => {
    expect(formatCoordinatePair(0, -0)).toBe("0.000000 -0.000000");
    expect(formatIcrsSexagesimalPair(0, -0)).toBe("00:00:00.00 -00:00:00.0");
  });

  test("longitude wrap and rounding", () => {
    expect(formatCoordinatePair(360, 0)).toBe("0.000000 +0.000000");
    expect(formatIcrsSexagesimalPair(359.9999999, 90)).toBe(
      "00:00:00.00 +90:00:00.0",
    );
  });

  test("four decimal places", () => {
    expect(formatCoordinatePair(120.123456, -30.987654, 4)).toBe(
      "120.1235 -30.9877",
    );
  });

  test("invalid coordinates", () => {
    expect(formatCoordinatePair(null, 0)).toBeNull();
    expect(formatCoordinatePair(0, null)).toBeNull();
    expect(formatCoordinatePair(NaN, 0)).toBeNull();
    expect(formatCoordinatePair(0, 91)).toBeNull();
    expect(formatIcrsSexagesimalPair(0, Infinity)).toBeNull();
  });
});
