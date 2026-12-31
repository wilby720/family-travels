import { describe, expect, it } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clusterPhotosIntoTrips } from "./cluster";
import { scanTakeoutDirectory } from "./takeout";

function makeSidecar(opts: {
  title: string;
  isoDateTime: string;
  lat?: number;
  lng?: number;
  useExif?: boolean;
  description?: string;
}) {
  const ts = String(Math.floor(Date.parse(opts.isoDateTime) / 1000));
  const geo = {
    latitude: opts.lat ?? 0.0,
    longitude: opts.lng ?? 0.0,
    altitude: 0.0,
    latitudeSpan: 0.0,
    longitudeSpan: 0.0,
  };
  return JSON.stringify({
    title: opts.title,
    description: opts.description || "",
    photoTakenTime: { timestamp: ts, formatted: opts.isoDateTime },
    geoData: opts.useExif ? { latitude: 0.0, longitude: 0.0 } : geo,
    geoDataExif: opts.useExif ? geo : { latitude: 0.0, longitude: 0.0 },
  });
}

describe("Google Photos Takeout Harvester", () => {
  it("scans legacy .json and post-2024 .supplemental-metadata.json, filters home photos, and clusters trips", async () => {
    const root = await mkdtemp(join(tmpdir(), "takeout-test-"));
    try {
      // Folder 1: Generic yearly folder with home photos (Denver) + Yellowstone road trip
      const year2024 = join(root, "Photos from 2024");
      await mkdir(year2024, { recursive: true });

      // Home photos in Denver (39.7392, -104.9903) — should be filtered out
      await writeFile(
        join(year2024, "IMG_001.jpg.supplemental-metadata.json"),
        makeSidecar({
          title: "IMG_001.jpg",
          isoDateTime: "2024-06-01T15:00:00Z",
          lat: 39.74,
          lng: -104.99,
        }),
      );
      await writeFile(
        join(year2024, "IMG_002.jpg.json"),
        makeSidecar({
          title: "IMG_002.jpg",
          isoDateTime: "2024-06-02T15:00:00Z",
          lat: 0.0,
          lng: 0.0,
        }),
      );

      // Yellowstone road trip (July 10–12, 2024) across 2 stops (>2.5km apart)
      await writeFile(
        join(year2024, "PXL_101.jpg.supplemental-metadata.json"),
        makeSidecar({
          title: "PXL_101.jpg",
          isoDateTime: "2024-07-10T16:00:00Z",
          lat: 44.4605,
          lng: -110.8281,
          description: "Old Faithful eruption",
        }),
      );
      await writeFile(
        join(year2024, "PXL_102.jpg.supplemental-metadata.json"),
        makeSidecar({
          title: "PXL_102.jpg",
          isoDateTime: "2024-07-10T16:30:00Z",
          lat: 44.461,
          lng: -110.829,
        }),
      );
      await writeFile(
        join(year2024, "PXL_103.jpg.json"),
        makeSidecar({
          title: "PXL_103.jpg",
          isoDateTime: "2024-07-12T18:00:00Z",
          lat: 44.7197,
          lng: -110.4969,
          useExif: true,
          description: "Grand Canyon of the Yellowstone",
        }),
      );

      // Folder 2: Named album folder — Italy Summer 2025
      const italyAlbum = join(root, "Italy Summer 2025");
      await mkdir(italyAlbum, { recursive: true });
      for (let i = 1; i <= 4; i++) {
        await writeFile(
          join(italyAlbum, `IT_${i}.jpg.supplemental-metadata.json`),
          makeSidecar({
            title: `IT_${i}.jpg`,
            isoDateTime: `2025-08-0${i}T12:00:00Z`,
            lat: 41.9028 + i * 0.001,
            lng: 12.4964,
          }),
        );
      }

      // Non-photo metadata file that should be ignored
      await writeFile(
        join(italyAlbum, "metadata.json"),
        JSON.stringify({ title: "Italy Summer 2025" }),
      );

      const { records } = await scanTakeoutDirectory(root);
      const { batch, stats } = clusterPhotosIntoTrips(records, {
        homeLat: 39.7392,
        homeLng: -104.9903,
        homeRadiusKm: 40,
        minPhotosPerTrip: 3,
      });

      expect(stats.skippedHomeRadius).toBe(1);
      expect(stats.skippedNoLocationOrAlbum).toBe(1);
      expect(stats.tripsGenerated).toBe(2);
      expect(batch.trips).toHaveLength(2);

      // Sorted newest first: Italy 2025 then Yellowstone 2024
      expect(batch.trips[0].title).toBe("Italy Summer 2025");
      expect(batch.trips[0].startDate).toBe("2025-08-01");
      expect(batch.trips[0].endDate).toBe("2025-08-04");
      expect(batch.trips[0].importHash).toBeTruthy();

      expect(batch.trips[1].startDate).toBe("2024-07-10");
      expect(batch.trips[1].endDate).toBe("2024-07-12");
      expect(batch.trips[1].activities.length).toBe(2);
      expect(batch.trips[1].activities[0].title).toBe("Old Faithful eruption");
      expect(batch.trips[1].activities[1].title).toBe(
        "Grand Canyon of the Yellowstone",
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
