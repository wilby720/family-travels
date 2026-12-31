import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

export interface PhotoMetadataRecord {
  filePath: string;
  title: string;
  description?: string;
  albumName?: string;
  takenAtMs: number;
  takenDateIso: string; // YYYY-MM-DD (UTC)
  latitude?: number;
  longitude?: number;
}

interface RawTakeoutGeo {
  latitude?: number;
  longitude?: number;
}

interface RawTakeoutJson {
  title?: string;
  description?: string;
  photoTakenTime?: { timestamp?: string };
  creationTime?: { timestamp?: string };
  geoData?: RawTakeoutGeo;
  geoDataExif?: RawTakeoutGeo;
}

const GENERIC_FOLDER_PATTERNS = [
  /^photos from \d{4}$/i,
  /^google photos$/i,
  /^takeout$/i,
  /^archive$/i,
  /^trash$/i,
  /^untitled/i,
];

const IGNORED_JSON_NAMES = new Set([
  "metadata.json",
  "print-subscriptions.json",
  "shared_album_comments.json",
  "user-generated-memory-titles.json",
  "archive_browser.html",
]);

function isValidCoordinate(geo?: RawTakeoutGeo): geo is { latitude: number; longitude: number } {
  if (!geo) return false;
  if (typeof geo.latitude !== "number" || typeof geo.longitude !== "number") {
    return false;
  }
  if (!Number.isFinite(geo.latitude) || !Number.isFinite(geo.longitude)) {
    return false;
  }
  // Google Photos Takeout encodes missing GPS as exact (0.0, 0.0)
  if (Math.abs(geo.latitude) < 1e-6 && Math.abs(geo.longitude) < 1e-6) {
    return false;
  }
  return (
    geo.latitude >= -90 &&
    geo.latitude <= 90 &&
    geo.longitude >= -180 &&
    geo.longitude <= 180
  );
}

export function isTakeoutPhotoSidecar(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith(".json")) return false;
  if (IGNORED_JSON_NAMES.has(lower)) return false;
  // Matches legacy `.jpg.json` as well as post-2024 `.supplemental-metadata.json`
  // and OS-truncated variants like `.supplemental-metad.json`
  return true;
}

export function extractAlbumName(filePath: string): string | undefined {
  const folder = basename(dirname(filePath)).trim();
  if (!folder) return undefined;
  if (GENERIC_FOLDER_PATTERNS.some((re) => re.test(folder))) {
    return undefined;
  }
  return folder;
}

export function parseTakeoutSidecar(
  rawText: string,
  filePath: string,
): PhotoMetadataRecord | null {
  let parsed: RawTakeoutJson;
  try {
    parsed = JSON.parse(rawText) as RawTakeoutJson;
  } catch {
    return null;
  }

  const tsString =
    parsed.photoTakenTime?.timestamp || parsed.creationTime?.timestamp;
  if (!tsString) return null;
  const tsSeconds = Number(tsString);
  if (!Number.isFinite(tsSeconds) || tsSeconds <= 0) return null;

  const takenAtMs = tsSeconds * 1000;
  const takenDateIso = new Date(takenAtMs).toISOString().slice(0, 10);

  const geo = isValidCoordinate(parsed.geoData)
    ? parsed.geoData
    : isValidCoordinate(parsed.geoDataExif)
      ? parsed.geoDataExif
      : undefined;

  return {
    filePath,
    title: (parsed.title || basename(filePath)).trim(),
    description: parsed.description?.trim() || undefined,
    albumName: extractAlbumName(filePath),
    takenAtMs,
    takenDateIso,
    latitude: geo?.latitude,
    longitude: geo?.longitude,
  };
}

export async function scanTakeoutDirectory(
  rootDir: string,
): Promise<{ records: PhotoMetadataRecord[]; jsonFilesScanned: number }> {
  const records: PhotoMetadataRecord[] = [];
  let jsonFilesScanned = 0;

  async function walk(dir: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && isTakeoutPhotoSidecar(entry.name)) {
        jsonFilesScanned++;
        const text = await readFile(fullPath, "utf8");
        const rec = parseTakeoutSidecar(text, fullPath);
        if (rec) {
          records.push(rec);
        }
      }
    }
  }

  await walk(rootDir);
  return { records, jsonFilesScanned };
}
