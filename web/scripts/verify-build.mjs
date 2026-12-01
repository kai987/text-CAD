import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { validatePlanMetadata, apartmentPlanRequirements, housePlanRequirements } from './plan-preview-validation.mjs';
import { verifySectionWasmArtifacts } from './section-wasm-artifacts.mjs';
import { verifyArtifactTransports, measureStaticFiles, checkStaticBuildBudget, STATIC_BUILD_LIMIT } from './artifact-transport.mjs';
import { releaseBase } from './release-build-meta.mjs';
import { reportBuildSizes, saveBuildSizes } from './build-size-report.mjs';
import { verifyBridgeSummaryAssets } from './bridge-summary.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const sizeFile = fileURLToPath(new URL('../.build-size.json', import.meta.url));
const sizes = await measureStaticFiles(dist);
await reportBuildSizes(sizeFile, sizes, STATIC_BUILD_LIMIT, process.env.GITHUB_STEP_SUMMARY);
const budget = checkStaticBuildBudget(sizes);
await verifySectionWasmArtifacts(dist);
const vectorMetadata = JSON.parse(await readFile(new URL('../src/plan-preview-metadata.json', import.meta.url), 'utf8'));
const house = JSON.parse(await readFile(resolve(dist, 'artifacts/output/review/design_manifest.json'), 'utf8'));
validatePlanMetadata(vectorMetadata,
  await readFile(resolve(dist, 'artifacts', vectorMetadata.source.path)),
  new Map(await Promise.all(vectorMetadata.floors.map(async floor => [
    floor.floor, await readFile(resolve(dist, 'artifacts', floor.path)),
  ]))), housePlanRequirements(house.parameters));
const apartmentMetadata = JSON.parse(await readFile(resolve(dist, 'artifacts/output/review/apartment_2ldk_preview.json'), 'utf8'));
validatePlanMetadata(apartmentMetadata,
  await readFile(resolve(dist, 'artifacts', apartmentMetadata.source.path)),
  new Map(await Promise.all(apartmentMetadata.floors.map(async floor => [
    floor.floor, await readFile(resolve(dist, 'artifacts', floor.path)),
  ]))), apartmentPlanRequirements);
const manifest = JSON.parse(await readFile(resolve(dist, 'artifacts/manifest.json'), 'utf8'));
await verifyArtifactTransports(resolve(dist, 'artifacts'), manifest);
await verifyBridgeSummaryAssets(resolve(dist, 'artifacts'), manifest);
const html = await readFile(resolve(dist, 'index.html'), 'utf8');
const base = releaseBase();
if (!html.includes(`src="${base}assets/`)) throw new Error(`Incorrect asset base; expected ${base}`);
const scripts = (await readdir(resolve(dist, 'assets'))).filter(x => x.endsWith('.js'));
for (const name of scripts) {
  const js = await readFile(resolve(dist, 'assets', name), 'utf8');
  if (/127\.0\.0\.1:3245|localhost:3245/.test(js)) throw new Error('Local CAD server dependency in build.');
}
console.log(`Verified ${Object.keys(manifest).length} asset hashes and static URLs under ${base}.`);
console.log(`Expanded static build: ${budget.bytes} / ${budget.limitBytes} bytes across ${budget.files} files.`);
await saveBuildSizes(sizeFile, sizes);
