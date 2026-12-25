import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  fetchObject,
  fetchObjects,
  nameIncludesPgc,
  parameterRows,
  type CatalogObject,
  type CatalogObjectDetail,
  type ColumnMeta,
} from "../api/objects.ts";
import { AladinMap, type SkyFocus } from "../components/AladinMap.tsx";
import { ObjectCoordinates } from "../components/ObjectCoordinates.tsx";
import { ObjectMeasurementExports } from "../components/ObjectMeasurementExports.tsx";
import { ExternalCatalogLinks } from "../components/ExternalCatalogLinks.tsx";
import { ObjectGroupLinks } from "../components/ObjectGroupLinks.tsx";
import { ObservedParameterCards } from "../components/ObservedParameterCards.tsx";
import { PhysicalParametersTable } from "../components/PhysicalParametersTable.tsx";
import { objectFovDecision } from "../lib/objectFov.ts";
import {
  projectedScaleLabel,
  type GalaxyAngularScale,
} from "../lib/galaxyAngularScale.ts";
import { otherSkyObjects } from "../lib/skyContext.ts";
import {
  GALAXY_SURVEYS,
  QUICK_SURVEYS,
  galaxySurvey,
  type GalaxySurveyKey,
} from "../lib/galaxySurveys.ts";
import "../components/galaxySurveyControls.css";
import { automaticSurvey } from "../lib/galaxySurveyCoverage.ts";

function SurveyMenu({
  value,
  exclude,
  autoMode,
  onAuto,
  onChange,
}: {
  value: GalaxySurveyKey;
  exclude?: GalaxySurveyKey;
  autoMode?: boolean;
  onAuto?: () => void;
  onChange: (key: GalaxySurveyKey) => void;
}) {
  const categories = [...new Set(GALAXY_SURVEYS.map((item) => item.category))];
  return (
    <select
      aria-label={exclude ? "All overlay surveys" : "All sky surveys"}
      title={galaxySurvey(value).label + " — " + galaxySurvey(value).bands}
      value={
        autoMode
          ? "auto"
          : QUICK_SURVEYS.some((item) => item.key === value)
            ? "more"
            : value
      }
      onChange={(event) => {
        if (event.currentTarget.value === "auto") {
          onAuto?.();
          return;
        }
        const item = GALAXY_SURVEYS.find(
          (s) => s.key === event.currentTarget.value,
        );
        if (item && item.key !== exclude) onChange(item.key);
      }}
    >
      <option value="more" disabled>
        More
      </option>
      {onAuto && <option value="auto">Auto</option>}
      {categories.map((category) => (
        <optgroup key={category} label={category}>
          {GALAXY_SURVEYS.filter(
            (item) => item.category === category && item.key !== exclude,
          ).map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function ObjectPage() {
  const { pgc: pgcParam } = useParams<{ pgc: string }>();
  const pgc = Number(pgcParam);
  const [data, setData] = useState<CatalogObjectDetail | null>(null);
  const [schema, setSchema] = useState<Record<string, ColumnMeta> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [skyCatalog, setSkyCatalog] = useState<CatalogObject[]>([]);
  const [skyCatalogError, setSkyCatalogError] = useState(false);
  const [manualSurvey, setManualSurvey] = useState<{
    pgc: number;
    key: GalaxySurveyKey;
  } | null>(null);
  const auto = automaticSurvey(data);
  const surveyKey = manualSurvey?.pgc === pgc ? manualSurvey.key : auto.key;
  function setSurveyKey(key: GalaxySurveyKey) {
    setManualSurvey({ pgc, key });
  }
  const [workspaceHidden, setWorkspaceHidden] = useState(false);
  const [surveyError, setSurveyError] = useState<string | null>(null);
  const survey = galaxySurvey(surveyKey);
  const [comparisonSurveyKey, setComparisonSurveyKey] =
    useState<GalaxySurveyKey>("galex");
  const [comparisonOpacityPercent, setComparisonOpacityPercent] = useState(0);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [angularScale, setAngularScale] = useState<GalaxyAngularScale | null>(
    null,
  );
  useEffect(() => {
    setAngularScale(null);
    setComparisonOpacityPercent(0);
    setComparisonError(null);
  }, [pgc]);
  const effectiveComparisonKey =
    comparisonSurveyKey === surveyKey
      ? surveyKey === "galex"
        ? "dss2"
        : "galex"
      : comparisonSurveyKey;
  const comparisonSurvey = galaxySurvey(effectiveComparisonKey);
  function chooseBase(key: GalaxySurveyKey) {
    setSurveyError(null);
    setComparisonError(null);
    if (key === effectiveComparisonKey) setComparisonSurveyKey(surveyKey);
    setSurveyKey(key);
  }
  function swapSurveys() {
    setSurveyError(null);
    setComparisonError(null);
    setSurveyKey(effectiveComparisonKey);
    setComparisonSurveyKey(surveyKey);
    setComparisonOpacityPercent(100 - comparisonOpacityPercent);
  }

  useEffect(() => {
    if (!Number.isFinite(pgc)) {
      setError("Object not found");
      setData(null);
      setSchema(null);
      return;
    }

    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const response = await fetchObject(pgc);
        if (!cancelled) {
          setData(response.data);
          setSchema(response.schema);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setData(null);
          setSchema(null);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load object",
          );
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [pgc]);

  useEffect(() => {
    let cancelled = false;

    async function loadSkyCatalog(): Promise<void> {
      try {
        const objects = await fetchObjects();
        if (!cancelled) {
          setSkyCatalog(objects);
          setSkyCatalogError(false);
        }
      } catch {
        if (!cancelled) {
          setSkyCatalog([]);
          setSkyCatalogError(true);
        }
      }
    }

    void loadSkyCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  const contextObjects = useMemo(
    () =>
      otherSkyObjects(
        skyCatalog,
        pgc,
        data !== null &&
          typeof data.ra === "number" &&
          typeof data.dec === "number"
          ? { ra: data.ra, dec: data.dec }
          : null,
        10,
      ),
    [skyCatalog, pgc, data],
  );

  const rows = useMemo(() => {
    if (data === null || schema === null) {
      return [];
    }
    return parameterRows(data, schema);
  }, [data, schema]);

  const mapObjects = useMemo(() => {
    if (data === null) {
      return [];
    }
    return [
      {
        pgc: data.pgc,
        name: data.name,
        ra: data.ra ?? null,
        dec: data.dec ?? null,
        bt: data.bt ?? null,
        b_mag: data.b_mag ?? null,
        abs_b_mag:
          skyCatalog.find((row) => row.pgc === data.pgc)?.abs_b_mag ?? null,
        ks_mag: data.ks_mag ?? null,
        v_hel: data.v_hel ?? null,
        lvg_v_hel_kms: data.lvg_v_hel_kms ?? null,
        type_name: data.type_name ?? null,
        a26_arcmin: data.a26_arcmin ?? null,
        morphology_t: data.morphology_t ?? null,
        w50_kms: data.w50_kms ?? null,
        names: data.names,
      },
    ];
  }, [data, skyCatalog]);

  const focus = useMemo((): SkyFocus | null => {
    if (
      data === null ||
      typeof data.ra !== "number" ||
      typeof data.dec !== "number"
    ) {
      return null;
    }
    return { ra: data.ra, dec: data.dec, requestId: data.pgc };
  }, [data]);

  const initialFov = data === null ? null : objectFovDecision(data);
  // The detail API does not expose the adopted distance; use the matching
  // canonical PGC from the actual catalogue list. Never invent a distance.
  const scaleDistance =
    data === null
      ? null
      : (skyCatalog.find((row) => row.pgc === data.pgc) ?? null);
  const projectedScale =
    angularScale === null
      ? null
      : projectedScaleLabel(angularScale.arcmin, scaleDistance?.dist ?? null);
  const compactProjectedScale =
    projectedScale?.replace(/ projected$/, "") ?? null;

  return (
    <main className="catalog catalog--object">
      {error !== null ? (
        <p className="catalog-status catalog-status-error">{error}</p>
      ) : null}
      {data === null && error === null ? (
        <p className="catalog-status">Loading object…</p>
      ) : null}

      {data !== null ? (
        <>
          <div
            className={
              focus === null
                ? "object-layout object-layout--no-map"
                : "object-layout"
            }
          >
            {focus !== null ? (
              <section className="catalog-sky" aria-label="Sky">
                <div className="galaxy-sky-view">
                  <AladinMap
                    objects={mapObjects}
                    contextObjects={contextObjects}
                    focus={focus}
                    fov={initialFov?.degrees}
                    onDetailScaleChange={setAngularScale}
                    detailSurveyId={
                      new URL(survey.hips, window.location.origin).href
                    }
                    onDetailSurveyError={setSurveyError}
                    detailOverlaySurveyId={
                      comparisonOpacityPercent > 0
                        ? new URL(comparisonSurvey.hips, window.location.origin)
                            .href
                        : null
                    }
                    detailOverlayOpacity={comparisonOpacityPercent / 100}
                    onDetailOverlayError={setComparisonError}
                  />
                  {angularScale !== null && (
                    <div
                      className="galaxy-angular-scale"
                      role="img"
                      aria-label={
                        `Angular scale ${angularScale.angleLabel}` +
                        (projectedScale !== null && scaleDistance !== null
                          ? `, approximately ${projectedScale} at adopted distance ${scaleDistance.dist} Mpc` +
                            (scaleDistance.distance_method
                              ? ` (${scaleDistance.distance_method})`
                              : "")
                          : "")
                      }
                    >
                      <span
                        className="galaxy-angular-scale-ruler"
                        style={{ width: angularScale.pixels }}
                        aria-hidden="true"
                      />
                      <span
                        className="galaxy-angular-scale-label"
                        aria-hidden="true"
                      >
                        {angularScale.angleLabel}
                        {compactProjectedScale !== null
                          ? ` ≈ ${compactProjectedScale}`
                          : ""}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="sky-workspace-toggle"
                    aria-label={
                      workspaceHidden
                        ? "Show survey controls"
                        : "Hide survey controls"
                    }
                    aria-expanded={!workspaceHidden}
                    title={
                      workspaceHidden
                        ? "Show survey controls"
                        : "Hide survey controls"
                    }
                    onClick={() => setWorkspaceHidden(!workspaceHidden)}
                  >
                    {workspaceHidden ? "Show controls" : "Hide"}
                  </button>
                  {!workspaceHidden && (
                    <>
                      <div className="sky-workspace-bar sky-workspace-top">
                        <div
                          className="galaxy-survey-choices"
                          role="group"
                          aria-label="Base survey"
                        >
                          {QUICK_SURVEYS.map((item) => (
                            <button
                              key={item.key}
                              type="button"
                              aria-label={item.label}
                              title={item.label}
                              aria-pressed={surveyKey === item.key}
                              onClick={() => chooseBase(item.key)}
                            >
                              {item.short}
                            </button>
                          ))}
                          <SurveyMenu
                            value={surveyKey}
                            autoMode={manualSurvey?.pgc !== pgc}
                            onAuto={() => {
                              setSurveyError(null);
                              setManualSurvey(null);
                            }}
                            onChange={chooseBase}
                          />
                        </div>
                      </div>
                      <div className="sky-workspace-bar sky-workspace-bottom galaxy-comparison-panel">
                        <div
                          className="galaxy-survey-choices"
                          role="group"
                          aria-label="Comparison survey"
                        >
                          {QUICK_SURVEYS.map((item) => (
                            <button
                              key={item.key}
                              type="button"
                              aria-label={`Compare ${item.label}`}
                              title={item.label}
                              disabled={item.key === surveyKey}
                              aria-pressed={effectiveComparisonKey === item.key}
                              onClick={() => {
                                setComparisonError(null);
                                setComparisonSurveyKey(item.key);
                              }}
                            >
                              {item.short}
                            </button>
                          ))}
                          <SurveyMenu
                            value={effectiveComparisonKey}
                            exclude={surveyKey}
                            onChange={(key) => {
                              setComparisonError(null);
                              setComparisonSurveyKey(key);
                            }}
                          />
                        </div>
                        <div className="sky-workspace-blend">
                          <span title={survey.label}>
                            {QUICK_SURVEYS.find(
                              (item) => item.key === surveyKey,
                            )?.short ?? survey.label}
                          </span>
                          <input
                            id="galaxy-comparison-opacity"
                            type="range"
                            aria-label="Overlay opacity"
                            min={0}
                            max={100}
                            step={1}
                            value={comparisonOpacityPercent}
                            onChange={(event) => {
                              const opacity = Number(event.currentTarget.value);
                              setComparisonOpacityPercent(opacity);
                              if (opacity === 0) setComparisonError(null);
                            }}
                          />
                          <span title={comparisonSurvey.label}>
                            {QUICK_SURVEYS.find(
                              (item) => item.key === effectiveComparisonKey,
                            )?.short ?? comparisonSurvey.label}
                          </span>
                          <output htmlFor="galaxy-comparison-opacity">
                            {comparisonOpacityPercent}%
                          </output>
                          <button
                            type="button"
                            title="Swap surveys"
                            aria-label="Swap surveys"
                            onClick={swapSurveys}
                          >
                            ⇄
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                {surveyError ? <p role="alert">{surveyError}</p> : null}
                {comparisonError ? <p role="alert">{comparisonError}</p> : null}
                {initialFov?.note ? (
                  <p className="catalog-status" role="status">
                    {initialFov.note}
                  </p>
                ) : null}
                {/* Stage 03c: group context under sky survey */}
                <ObjectGroupLinks pgc={data.pgc} />
                <ExternalCatalogLinks pgc={data.pgc} />
                {skyCatalogError ? (
                  <p className="catalog-status" role="status">
                    Other catalog objects could not be loaded.
                  </p>
                ) : null}
              </section>
            ) : null}
            <div className="object-details">
              <section className="object-identity" aria-label="Object">
                <div
                  className="object-title-row"
                  style={{ alignItems: "center" }}
                >
                  <h2 className="object-title">{data.name}</h2>
                  {data.type_name?.trim() ? (
                    <span
                      className="object-nature"
                      title="Object type"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        alignSelf: "center",
                        minHeight: 23,
                        lineHeight: 1.05,
                        position: "relative",
                        top: -1,
                      }}
                    >
                      {data.type_name}
                    </span>
                  ) : null}
                </div>
                {!nameIncludesPgc(data.name, data.pgc) ? (
                  <p className="object-pgc">PGC {data.pgc}</p>
                ) : null}
                {data.names.length > 0 ? (
                  <ul className="object-aliases">
                    {data.names.map((alias) => (
                      <li key={alias}>{alias}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
              <ObjectCoordinates object={data} />
              {focus === null ? <ObjectGroupLinks pgc={data.pgc} /> : null}
              {focus === null ? <ExternalCatalogLinks pgc={data.pgc} /> : null}
              <ObservedParameterCards rows={rows} pgc={pgc} />
              <PhysicalParametersTable pgc={pgc} />
              <ObjectMeasurementExports galaxy={data} observed={rows} />
            </div>
          </div>
        </>
      ) : null}
    </main>
  );
}
