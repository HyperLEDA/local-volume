import type { ReactNode } from "react";
import {
  CoordinateCopyButton,
  type CoordinateCopyOption,
} from "./CoordinateCopyButton.tsx";
import type { CatalogObjectDetail } from "../api/objects.ts";
import {
  formatCoordinatePair,
  formatIcrsSexagesimalPair,
  formatClipboardDegrees,
  formatClipboardHms,
  formatClipboardDms,
  formatDecDms,
  formatDegrees,
  formatRaHms,
  icrsToGalactic,
  galacticToSupergalactic,
} from "../lib/coordinates.ts";

type ObjectCoordinatesProps = { object: CatalogObjectDetail };

function renderRaHmsWithSuperscripts(text: string): ReactNode {
  const parts = /^(\d{2})h (\d{2})m (\d{2}\.\d{2})s$/.exec(text);
  if (!parts) return text;

  return (
    <>
      {parts[1]}
      <sup>h</sup> {parts[2]}
      <sup>m</sup> {parts[3]}
      <sup>s</sup>
    </>
  );
}

function CoordinateValue({
  label,
  value,
  options,
}: {
  label: string;
  value: ReactNode;
  options: CoordinateCopyOption[];
}) {
  return (
    <div className="coordinate-value">
      <span className="coordinate-label">{label}</span>
      <span className="coordinate-number">
        {value}
        <CoordinateCopyButton label={`Copy ${label}`} options={options} />
      </span>
    </div>
  );
}

function angularOptions(
  value: number | null | undefined,
  longitude: boolean,
  pair: string | null,
  system: string,
): CoordinateCopyOption[] {
  return [
    {
      label: "Decimal degrees",
      value: formatClipboardDegrees(value, 4, !longitude),
    },
    {
      label: "Sexagesimal (DMS)",
      value: formatClipboardDms(value, longitude),
    },
    {
      label: `${system} pair`,
      value: pair,
    },
  ];
}

export function ObjectCoordinates({ object }: ObjectCoordinatesProps) {
  const ra = object.ra ?? null;
  const dec = object.dec ?? null;
  const galactic = ra !== null && dec !== null ? icrsToGalactic(ra, dec) : null;
  const supergalactic = galactic ? galacticToSupergalactic(galactic) : null;

  const icrsPairs: CoordinateCopyOption[] = [
    {
      label: "ICRS pair - sexagesimal",
      value: formatIcrsSexagesimalPair(ra, dec),
    },
    {
      label: "ICRS pair - degrees",
      value: formatCoordinatePair(ra, dec),
    },
  ];

  const galacticPair = formatCoordinatePair(
    galactic?.longitude,
    galactic?.latitude,
    4,
  );

  const supergalacticPair = formatCoordinatePair(
    supergalactic?.longitude,
    supergalactic?.latitude,
    4,
  );

  return (
    <section
      className="object-coordinates"
      aria-labelledby="object-coordinates-heading"
    >
      <h3 id="object-coordinates-heading" className="object-section-heading">
        Coordinates
      </h3>

      <div className="coordinate-systems">
        <div className="coordinate-system">
          <h4>
            Equatorial <span>ICRS</span>
          </h4>

          <table className="coordinate-equatorial-table">
            <thead>
              <tr>
                <th scope="col" aria-label="Coordinate axis" />
                <th scope="col">Sexagesimal</th>
                <th scope="col">Degrees</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">α</th>
                <td>{renderRaHmsWithSuperscripts(formatRaHms(ra))}</td>
                <td>
                  {formatDegrees(ra)}
                  <CoordinateCopyButton
                    label="Copy right ascension"
                    options={[
                      {
                        label: "Sexagesimal (HMS)",
                        value: formatClipboardHms(ra),
                      },
                      {
                        label: "Decimal degrees",
                        value: formatClipboardDegrees(ra),
                      },
                      ...icrsPairs,
                    ]}
                  />
                </td>
              </tr>
              <tr>
                <th scope="row">δ</th>
                <td>{formatDecDms(dec)}</td>
                <td>
                  {formatDegrees(dec, 6, true)}
                  <CoordinateCopyButton
                    label="Copy declination"
                    options={[
                      {
                        label: "Sexagesimal (DMS)",
                        value: formatClipboardDms(dec),
                      },
                      {
                        label: "Decimal degrees",
                        value: formatClipboardDegrees(dec, 6, true),
                      },
                      ...icrsPairs,
                    ]}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="coordinate-system">
          <h4>Galactic</h4>
          <div className="coordinate-grid">
            <CoordinateValue
              label="l"
              value={formatDegrees(galactic?.longitude, 4)}
              options={angularOptions(
                galactic?.longitude,
                true,
                galacticPair,
                "Galactic",
              )}
            />
            <CoordinateValue
              label="b"
              value={formatDegrees(galactic?.latitude, 4, true)}
              options={angularOptions(
                galactic?.latitude,
                false,
                galacticPair,
                "Galactic",
              )}
            />
          </div>
        </div>

        <div className="coordinate-system">
          <h4>Supergalactic</h4>
          <div className="coordinate-grid">
            <CoordinateValue
              label="SGL"
              value={formatDegrees(supergalactic?.longitude, 4)}
              options={angularOptions(
                supergalactic?.longitude,
                true,
                supergalacticPair,
                "Supergalactic",
              )}
            />
            <CoordinateValue
              label="SGB"
              value={formatDegrees(supergalactic?.latitude, 4, true)}
              options={angularOptions(
                supergalactic?.latitude,
                false,
                supergalacticPair,
                "Supergalactic",
              )}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
