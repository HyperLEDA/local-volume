import snapshot from "./galaxySurveyCoverage.json";
import type { GalaxySurveyKey } from "./galaxySurveys.ts";
type Position = {
  pgc: number;
  ra?: number | null;
  dec?: number | null;
  a26_arcmin?: number | null;
};
export function automaticSurvey(object: Position | null): {
  key: GalaxySurveyKey;
  reason: string;
} {
  const row =
    object &&
    (
      snapshot as Record<
        string,
        {
          survey: string;
          ra: number | null;
          dec: number | null;
          diameter_arcmin: number | null;
          desi_status: string;
        }
      >
    )[String(object.pgc)];
  if (
    !object ||
    !row ||
    typeof object.ra !== "number" ||
    typeof object.dec !== "number" ||
    row.ra === null ||
    row.dec === null ||
    Math.abs(row.ra - object.ra) > 1e-7 ||
    Math.abs(row.dec - object.dec) > 1e-7 ||
    (row.diameter_arcmin === null
      ? (object.a26_arcmin ?? null) !== null
      : typeof object.a26_arcmin !== "number" ||
        Math.abs(row.diameter_arcmin - object.a26_arcmin) > 1e-6)
  )
    return { key: "dss2", reason: "DESI coverage unknown or outdated" };
  return row.survey === "desi"
    ? {
        key: "desi",
        reason:
          row.desi_status === "CenterOnly"
            ? "DESI center covered; size unknown"
            : "DESI coverage sufficient",
      }
    : { key: "dss2", reason: "DESI coverage insufficient" };
}
