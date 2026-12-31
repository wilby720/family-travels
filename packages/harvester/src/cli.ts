import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { clusterPhotosIntoTrips } from "./cluster";
import {
  createNominatimResolver,
  enrichTripsWithPlaceNames,
} from "./geocode";
import { scanTakeoutDirectory } from "./takeout";

function printHelp() {
  console.log(`
Family Travels — Google Photos Takeout Harvester (Local Only)

Scans Google Photos Takeout metadata sidecars (.json / .supplemental-metadata.json)
without uploading or reading image binaries, clusters away-from-home photo bursts
into candidate trips & activities, resolves GPS coordinates to real place names
via OpenStreetMap Nominatim (free, cached locally), and writes a seed JSON file.

Usage:
  bun run harvest -- --input <takeout-dir> [options]

Options:
  --input <dir>           Path to extracted Google Photos Takeout folder (required)
  --out <file>            Output JSON path (default: seed-trips.json)
  --home-lat <number>     Home latitude to filter out local everyday photos
  --home-lng <number>     Home longitude to filter out local everyday photos
  --home-radius-km <num>  Exclude photos within this km of home (default: 40)
  --max-gap-days <num>    Max gap in days inside one trip (default: 3)
  --min-photos <num>      Minimum photos to form a candidate trip (default: 3)
  --no-geocode            Skip OpenStreetMap place-name lookup (keep raw GPS coords)
  --help                  Show this help message
`);
}

// Normalize negative numeric flag values (e.g., `--home-lng -104.9903` -> `--home-lng=-104.9903`)
// so node:util parseArgs does not treat Western/Southern coordinates as flags.
const rawArgs = Bun.argv.slice(2);
const normalizedArgs: string[] = [];
for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  const next = rawArgs[i + 1];
  if (
    (arg === "--home-lat" || arg === "--home-lng") &&
    next !== undefined &&
    /^-\d/.test(next)
  ) {
    normalizedArgs.push(`${arg}=${next}`);
    i++;
  } else {
    normalizedArgs.push(arg);
  }
}

const { values } = parseArgs({
  args: normalizedArgs,
  options: {
    input: { type: "string" },
    out: { type: "string", default: "seed-trips.json" },
    "home-lat": { type: "string" },
    "home-lng": { type: "string" },
    "home-radius-km": { type: "string", default: "40" },
    "max-gap-days": { type: "string", default: "3" },
    "min-photos": { type: "string", default: "3" },
    "no-geocode": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (values.help || !values.input) {
  printHelp();
  process.exit(values.help ? 0 : 1);
}

const inputDir = resolve(values.input);
const outFile = resolve(values.out!);

const homeLat = values["home-lat"] ? Number(values["home-lat"]) : undefined;
const homeLng = values["home-lng"] ? Number(values["home-lng"]) : undefined;
const homeRadiusKm = Number(values["home-radius-km"]);
const maxGapDays = Number(values["max-gap-days"]);
const minPhotosPerTrip = Number(values["min-photos"]);

console.log(`Scanning Takeout metadata in ${inputDir}...`);
const { records, jsonFilesScanned } = await scanTakeoutDirectory(inputDir);

const { batch: rawBatch, activityCoords, stats } = clusterPhotosIntoTrips(
  records,
  {
    homeLat,
    homeLng,
    homeRadiusKm,
    maxGapDays,
    minPhotosPerTrip,
  },
);

let finalBatch = rawBatch;
let geocodeLookups = 0;

if (!values["no-geocode"] && rawBatch.trips.length > 0) {
  const cachePath = resolve(import.meta.dir, "../.geocode-cache.json");
  console.log(
    `Resolving real place names via OpenStreetMap Nominatim (cached at ${cachePath})...`,
  );
  const nominatim = createNominatimResolver({ cachePath });
  finalBatch = await enrichTripsWithPlaceNames(
    rawBatch,
    activityCoords,
    nominatim.resolve,
  );
  await nominatim.flushCache();
  geocodeLookups = nominatim.getNetworkCallCount();
}

await writeFile(outFile, JSON.stringify(finalBatch, null, 2), "utf8");

console.log(`
✅ Harvest complete!
   JSON sidecars scanned:    ${jsonFilesScanned}
   Valid photo records:      ${stats.totalRecords}
   Skipped (no GPS/album):   ${stats.skippedNoLocationOrAlbum}
   Skipped (near home):      ${stats.skippedHomeRadius}
   Skipped (tiny bursts):    ${stats.skippedSmallClusters}
   Candidate trips created:  ${stats.tripsGenerated}
   Place-name lookups:       ${values["no-geocode"] ? "skipped (--no-geocode)" : `${geocodeLookups} live (rest cached)`}
   Output written to:        ${outFile}

Next step: open Family Travels -> click "Import" -> select ${outFile}.
`);
