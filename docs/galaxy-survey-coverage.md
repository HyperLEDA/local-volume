# Galaxy survey coverage snapshot

The bundled JSON is a static geometric coverage estimate for the 1,677-object local catalogue used in December 2026. It is not a guarantee of image quality or tile availability. The source positions are ICRS RA/Dec in degrees and the observed a26 major-axis diameter in arcminutes. The calculation used CDS HiPS MOC FITS footprints, mocpy 0.21.0 and astropy 8.0.3. For known positive diameters it sampled 4096 deterministic equal-area points in a circular aperture of radius a26/2; sufficient coverage means the center is covered and the sampled fraction is at least 0.95. For unknown size, center coverage alone is used. DESI DR11 is selected for Sufficient or CenterOnly, otherwise DSS2. Changed or absent catalogue rows fall back to DSS2. This is not an elliptical aperture or a test of depth.

To refresh, export PGC, RA, Dec and a26_arcmin from the current catalogue, retrieve the survey MOC FITS files, recompute the aperture and center coverage and regenerate the JSON keyed by PGC with the existing schema. Validate counts and compare changed defaults before committing. The exact original sampling implementation is not bundled; this describes the method, not bitwise reproducibility.

DESI MOC: https://alasky.cds.unistra.fr/DESI-legacy-surveys/DR11/CDS_P_DESI-Legacy-Surveys_DR11_color/Moc.fits

Original input SHA-256 and counts:

```json
{
  "objects": 1677,
  "surveys": 8,
  "samples_per_aperture": 4096,
  "threshold": 0.95,
  "aperture": "Circular, radius a26/2",
  "catalogue_sha256": "3c1d8ce7ef5d38eb1a3830e9dc19163130154c4d9ee90d1eb419cf53c024a2db",
  "moc_sha256": {
    "2mass": "96bde37eb203f36cc0baa7e454323cfa392250a0d4ea1152e622a1efc30b6758",
    "desi": "9fae40a68da286daafc6febf7fafd79c6d7da0e75bf513b93731f837c73532e4",
    "dss2": "8f44a69323a0a319b5409cd9de22e9e3896597445f3c7716d189e2f476f9fc94",
    "galex": "a09f803c4367c80f9bc46e9a002b71c8a285ad89f737f13261d508ff340ae42c",
    "panstarrs": "0cb7c8c12f7f7966cfffee42c4c2013ba89562d6e46e064f09cc973f1d617ee8",
    "sdss": "1b7327f91612db66086f75217e27638481d193b849d87d4249ae570baf260993",
    "skymapper": "612df0d4518ba30f5311bbab851afc68e323e6a9a849fe4444295a8350043564",
    "unwise": "faaae7be696fc3f68ee1634a8c2fd095f725d6627659a271f36b648fb4a7e287"
  },
  "coverage": {
    "2mass": {
      "Sufficient": 1655,
      "CenterOnly": 22
    },
    "desi": {
      "Outside": 140,
      "Sufficient": 1525,
      "CenterOnly": 12
    },
    "dss2": {
      "Sufficient": 1655,
      "CenterOnly": 22
    },
    "galex": {
      "Sufficient": 1438,
      "Partial": 22,
      "Outside": 203,
      "CenterOnly": 14
    },
    "panstarrs": {
      "Sufficient": 1347,
      "Outside": 310,
      "Partial": 2,
      "CenterOnly": 18
    },
    "sdss": {
      "Outside": 683,
      "Sufficient": 975,
      "Partial": 5,
      "CenterOnly": 14
    },
    "skymapper": {
      "Outside": 825,
      "Sufficient": 842,
      "Partial": 2,
      "CenterOnly": 8
    },
    "unwise": {
      "Sufficient": 1655,
      "CenterOnly": 22
    }
  },
  "default_surveys": {
    "dss2": 140,
    "desi": 1537
  }
}
```
