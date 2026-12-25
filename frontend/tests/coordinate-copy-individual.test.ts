import { describe, expect, test } from "bun:test";
import {
  formatClipboardDegrees,
  formatClipboardHms,
  formatClipboardDms,
} from "../src/lib/coordinates.ts";

describe("Individual coordinate clipboard formats", () => {
  test("right ascension", () => {
    expect(formatClipboardHms(180)).toBe("12:00:00.00");
    expect(formatClipboardDegrees(180)).toBe("180.000000");
  });

  test("signed latitude and declination", () => {
    expect(formatClipboardDms(-20.5)).toBe("-20:30:00.0");
    expect(formatClipboardDms(-0)).toBe("-00:00:00.0");
    expect(formatClipboardDegrees(-0, 6, true)).toBe("-0.000000");
  });

  test("longitude above 90 degrees", () => {
    expect(formatClipboardDms(325.5, true)).toBe("325:30:00.0");
    expect(formatClipboardDms(359.9999999, true)).toBe("000:00:00.0");
    expect(formatClipboardDms(360, true)).toBe("000:00:00.0");
  });

  test("missing and invalid values", () => {
    expect(formatClipboardDegrees(null)).toBeNull();
    expect(formatClipboardHms(NaN)).toBeNull();
    expect(formatClipboardDms(91)).toBeNull();
    expect(formatClipboardDms(Infinity, true)).toBeNull();
  });
});
