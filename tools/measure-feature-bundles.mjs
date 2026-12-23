// Usage: node tools/measure-feature-bundles.mjs [path/to/esbuild/lib/main.js]
// esbuild is a measurement tool only; it is not a runtime dependency.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
const { build, version } = await import(process.argv[2]
  ? pathToFileURL(resolve(process.argv[2])).href : 'esbuild');
const root = fileURLToPath(new URL('../', import.meta.url));
const entries = ['src/qi-shuo.js', 'src/solar-time.js', 'src/ephemeris.js',
  'packages/bazi/dist/index.js', 'packages/ziwei/dist/index.js'];
const results = {};
for (const entry of entries) {
  const result = await build({ entryPoints: [entry], absWorkingDir: root,
    bundle: true, minify: true, platform: 'browser', format: 'esm',
    write: false, metafile: true });
  const bytes = result.outputFiles[0].contents;
  results[entry] = { bytes: bytes.length, gzipBytes: gzipSync(bytes).length,
    inputs: Object.keys(result.metafile.inputs) };
}
// Inspect emitted bytes, not the parse graph: unused modules can still be parsed.
const bodies = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const singles = new Map(bodies.map(body => [body + 'HeliocentricPosition', body]));
for (const name of ['greenwichSiderealTime', 'SKY_FRAME', 'SKY_BODIES', 'APPARENT_MODEL_INFO']) {
  singles.set(name, null);
}
const tables = [...bodies, 'moon'].map(body => 'src/' + body + '-series.js');
for (const [name, body] of singles) {
  const result = await build({
    stdin: { contents: 'export { ' + name + ' } from "./src/index.js"', resolveDir: root },
    absWorkingDir: root, bundle: true, minify: true, format: 'esm', write: false, metafile: true,
  });
  const emitted = Object.values(result.metafile.outputs)[0].inputs;
  const inputs = tables.filter(file => emitted[file]?.bytesInOutput > 0);
  if (body ? inputs.length !== 1 || inputs[0] !== 'src/' + body + '-series.js' : inputs.length) {
    throw new Error(name + ': unexpected ephemeris tables: ' + inputs.join(', '));
  }
  const bytes = result.outputFiles[0].contents;
  results[name] = { bytes: bytes.length, gzipBytes: gzipSync(bytes).length, inputs };
}
// Asteroid helpers must not pull in the dispatcher or another body's data.
const minorBodies = ['ceres', 'pallas', 'juno', 'vesta', 'eros', 'lilith_1181', 'chiron', 'pholus', 'nessus'];
for (const body of minorBodies) {
  for (const center of ['Helio', 'Geo']) {
    const name = body.replace('_', '') + center + 'centricPosition';
    const result = await build({
      stdin: { contents: 'export { ' + name + ' } from "asteroid-ephemeris-lite"', resolveDir: root },
      absWorkingDir: root, bundle: true, minify: true, format: 'esm', write: false, metafile: true,
    });
    const emitted = Object.values(result.metafile.outputs)[0].inputs;
    const inputs = Object.keys(emitted).filter(file =>
      emitted[file].bytesInOutput && file.includes('asteroids/src/generated/'));
    if (inputs.length !== 1 || !inputs[0].endsWith('/' + body + '.js') ||
        Boolean(emitted['src/earth-series.js']?.bytesInOutput) !== (center === 'Geo')) {
      throw new Error(name + ': unexpected tables: ' + inputs.join(', '));
    }
    const bytes = result.outputFiles[0].contents;
    results[name] = { bytes: bytes.length, gzipBytes: gzipSync(bytes).length, inputs };
  }
}
// Metadata and star lookups should not bundle rule tables or Han dictionaries.
for (const [pkg, name] of [
  ['huangli-lite', 'HUANGLI_LOCALE'], ['huangli-lite', 'ALMANAC_RULE_INFO'],
  ['ziwei-lite', 'STAR_CATALOG'], ['ziwei-lite', 'getStar'],
]) {
  const result = await build({
    stdin: { contents: `export { ${name} } from "${pkg}"`, resolveDir: root },
    absWorkingDir: root, bundle: true, minify: true, format: 'esm', write: false, metafile: true,
  });
  const emitted = Object.values(result.metafile.outputs)[0].inputs;
  const inputs = Object.keys(emitted).filter(file => emitted[file].bytesInOutput);
  const bytes = result.outputFiles[0].contents;
  // Ziwei stars and rules share one generated module; distinguish by emitted size.
  if (bytes.length > (pkg === 'ziwei-lite' ? 12000 : 1024)) {
    throw new Error(name + ': unexpected bundle size: ' + bytes.length);
  }
  results[name] = { bytes: bytes.length, gzipBytes: gzipSync(bytes).length, inputs };
}
console.log(JSON.stringify({ esbuild: version, results }, null, 2));
