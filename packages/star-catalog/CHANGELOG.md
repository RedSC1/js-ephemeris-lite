# Changelog

## 1.5.0

- Require `js-ephemeris-lite` ^1.5.0 with updated future ΔT and calendar
  boundaries. No changes to this package’s own APIs or data.

## 1.4.1

- Require `js-ephemeris-lite` ^1.4.1 for the lunar calendar boundary fixes. No changes to this package’s own APIs or data.

## 1.4.0

- Ship only catalog.tsp1.gz. Node.js and browsers restore the original TSC1 bytes before parsing. Both load functions retain their existing signatures and results.
- Breaking change for direct asset consumers: catalog.tsc1 is no longer exported. LITE_STAR_CATALOG_URL now points to the compressed file. Use loadLiteStarCatalogBytes() for raw TSC1. Browsers without DecompressionStream require HTTP Content-Encoding: gzip.
- Require `js-ephemeris-lite` ^1.4.0.
