# Regenerating asteroid tables

Run `npm run generate:compact -w asteroid-ephemeris-lite` at the repository root.
The offline inputs in `tools/input` retain the original Float32 fits. Do not
re-quantize generated JS. Tests run `npm run verify:compact`, which checks
the decoded bytes and reproduces all nine modules without writing them.

Only when replacing the source fits, from `packages/asteroids` run:

```sh
python3 tools/generate-asteroid-series.py /path/to/fits.py tools/input/asteroid-stable-data.js
python3 tools/generate-centaur-asteroid-series.py /path/to/canonical_npz-v2 tools/input/asteroid-centaur-data.js
npm run generate:compact
npm test
```

Before changing scales, compare positions against the original fits and
the reference ephemerides described in the package README. Keep the raw
inputs out of the published package.
