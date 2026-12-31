import { createHash } from "node:crypto";
import {
  tripImportBatchSchema,
  type Activity,
  type TripDraft,
  type TripImportBatch,
} from "@family-travels/contracts";
import { formatCoordinates, haversineKm } from "./geo";
import type { PhotoMetadataRecord } from "./takeout";

export interface ClusterOptions {
  homeLat?: number;
  homeLng?: number;
  homeRadiusKm?: number;
  maxGapDays?: number;
  maxJumpKm?: number;
  minPhotosPerTrip?: number;
  activitySplitKm?: number;
}

export interface HarvestResult {
  batch: TripImportBatch;
  activityCoords: Map<string, { lat: number; lng: number }>;
  stats: {
    totalRecords: number;
    skippedNoLocationOrAlbum: number;
    skippedHomeRadius: number;
    skippedSmallClusters: number;
    tripsGenerated: number;
  };
}

function computeImportHash(
  startDate: string,
  endDate: string,
  lat: number | undefined,
  lng: number | undefined,
  title: string,
): string {
  const key = [
    startDate,
    endDate,
    lat !== undefined ? lat.toFixed(2) : "nolat",
    lng !== undefined ? lng.toFixed(2) : "nolng",
    title.toLowerCase(),
  ].join("|");
  return createHash("sha256").update(key).digest("hex").slice(0, 16);
}

function pickCentroid(
  photos: PhotoMetadataRecord[],
): { lat: number; lng: number } | undefined {
  const withGeo = photos.filter(
    (p): p is PhotoMetadataRecord & { latitude: number; longitude: number } =>
      typeof p.latitude === "number" && typeof p.longitude === "number",
  );
  if (withGeo.length === 0) return undefined;
  const lat =
    withGeo.reduce((acc, p) => acc + p.latitude, 0) / withGeo.length;
  const lng =
    withGeo.reduce((acc, p) => acc + p.longitude, 0) / withGeo.length;
  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

function mostCommonAlbum(photos: PhotoMetadataRecord[]): string | undefined {
  const counts = new Map<string, number>();
  for (const p of photos) {
    if (p.albumName) {
      counts.set(p.albumName, (counts.get(p.albumName) || 0) + 1);
    }
  }
  let best: string | undefined;
  let bestCount = 0;
  for (const [name, count] of counts.entries()) {
    if (count > bestCount) {
      best = name;
      bestCount = count;
    }
  }
  return best;
}

function buildActivitiesForTrip(
  photos: PhotoMetadataRecord[],
  activitySplitKm: number,
  tripKey: string,
  activityCoords: Map<string, { lat: number; lng: number }>,
): Activity[] {
  // Group photos within a trip into day+location sub-clusters
  const subClusters: PhotoMetadataRecord[][] = [];

  for (const photo of photos) {
    const prevCluster = subClusters[subClusters.length - 1];
    if (!prevCluster) {
      subClusters.push([photo]);
      continue;
    }

    const prevLast = prevCluster[prevCluster.length - 1];
    const sameDay = prevLast.takenDateIso === photo.takenDateIso;
    let closeEnough = true;
    if (
      typeof prevLast.latitude === "number" &&
      typeof prevLast.longitude === "number" &&
      typeof photo.latitude === "number" &&
      typeof photo.longitude === "number"
    ) {
      closeEnough =
        haversineKm(
          prevLast.latitude,
          prevLast.longitude,
          photo.latitude,
          photo.longitude,
        ) <= activitySplitKm;
    }

    if (sameDay && closeEnough) {
      prevCluster.push(photo);
    } else {
      subClusters.push([photo]);
    }
  }

  return subClusters.slice(0, 25).map((cluster, idx) => {
    const id = `act-${idx + 1}`;
    const date = cluster[0].takenDateIso;
    const centroid = pickCentroid(cluster);
    if (centroid) {
      activityCoords.set(`${tripKey}:${id}`, centroid);
    }
    const firstCaption = cluster.find((p) => p.description)?.description;
    const location = centroid
      ? formatCoordinates(centroid.lat, centroid.lng)
      : undefined;

    const title = firstCaption
      ? firstCaption.slice(0, 120)
      : location
        ? `Stop near ${location}`
        : `Day ${idx + 1} highlights`;

    return {
      id,
      title,
      date,
      location,
      notes: `${cluster.length} ${cluster.length === 1 ? "photo" : "photos"} captured`,
    };
  });
}

export function clusterPhotosIntoTrips(
  records: PhotoMetadataRecord[],
  options: ClusterOptions = {},
): HarvestResult {
  const homeRadiusKm = options.homeRadiusKm ?? 40;
  const maxGapDays = options.maxGapDays ?? 3;
  const maxJumpKm = options.maxJumpKm ?? 400;
  const minPhotosPerTrip = options.minPhotosPerTrip ?? 3;
  const activitySplitKm = options.activitySplitKm ?? 2.5;
  const hasHome =
    typeof options.homeLat === "number" && typeof options.homeLng === "number";

  let skippedNoLocationOrAlbum = 0;
  let skippedHomeRadius = 0;
  const eligible: PhotoMetadataRecord[] = [];

  for (const rec of records) {
    const hasGeo =
      typeof rec.latitude === "number" && typeof rec.longitude === "number";

    if (!hasGeo && !rec.albumName) {
      skippedNoLocationOrAlbum++;
      continue;
    }

    if (hasHome && hasGeo) {
      const distKm = haversineKm(
        options.homeLat!,
        options.homeLng!,
        rec.latitude!,
        rec.longitude!,
      );
      if (distKm <= homeRadiusKm) {
        skippedHomeRadius++;
        continue;
      }
    }

    eligible.push(rec);
  }

  eligible.sort((a, b) => a.takenAtMs - b.takenAtMs);

  // Partition into candidate trips
  const rawTrips: PhotoMetadataRecord[][] = [];
  const maxGapMs = maxGapDays * 86_400_000;

  for (const photo of eligible) {
    const current = rawTrips[rawTrips.length - 1];
    if (!current) {
      rawTrips.push([photo]);
      continue;
    }

    const last = current[current.length - 1];
    const gapMs = photo.takenAtMs - last.takenAtMs;
    const sameAlbum = Boolean(
      photo.albumName && last.albumName && photo.albumName === last.albumName,
    );

    let bigJumpAcrossDays = false;
    if (
      !sameAlbum &&
      photo.takenDateIso !== last.takenDateIso &&
      typeof photo.latitude === "number" &&
      typeof photo.longitude === "number" &&
      typeof last.latitude === "number" &&
      typeof last.longitude === "number"
    ) {
      const dist = haversineKm(
        last.latitude,
        last.longitude,
        photo.latitude,
        photo.longitude,
      );
      bigJumpAcrossDays = dist > maxJumpKm;
    }

    if (gapMs > maxGapMs || bigJumpAcrossDays) {
      rawTrips.push([photo]);
    } else {
      current.push(photo);
    }
  }

  let skippedSmallClusters = 0;
  const tripDrafts: TripDraft[] = [];
  const activityCoords = new Map<string, { lat: number; lng: number }>();

  for (const cluster of rawTrips) {
    if (cluster.length < minPhotosPerTrip) {
      skippedSmallClusters++;
      continue;
    }

    const startDate = cluster[0].takenDateIso;
    const endDate = cluster[cluster.length - 1].takenDateIso;
    const centroid = pickCentroid(cluster);
    const albumName = mostCommonAlbum(cluster);
    const coordLabel = centroid
      ? formatCoordinates(centroid.lat, centroid.lng)
      : undefined;

    const title = albumName || `Trip (${startDate})`;
    const cleanedAlbumLocation = albumName
      ? albumName.replace(/^trip to\s+/i, "").trim() || albumName
      : undefined;
    const locationName = coordLabel
      ? albumName
        ? `${albumName} (${coordLabel})`
        : coordLabel
      : cleanedAlbumLocation || "Unknown Location";

    const importHash = computeImportHash(
      startDate,
      endDate,
      centroid?.lat,
      centroid?.lng,
      title,
    );
    const activities = buildActivitiesForTrip(
      cluster,
      activitySplitKm,
      importHash,
      activityCoords,
    );

    tripDrafts.push({
      title,
      startDate,
      endDate,
      locationName,
      latitude: centroid?.lat,
      longitude: centroid?.lng,
      summary: `Clustered from ${cluster.length} photos in Google Photos Takeout.`,
      tags: ["photos-seed"],
      activities,
      source: "google-photos-takeout",
      importHash,
    });
  }

  // Sort newest first to match the timeline
  tripDrafts.sort((a, b) => b.startDate.localeCompare(a.startDate));

  const batch = tripImportBatchSchema.parse({
    version: "1",
    generatedAt: new Date().toISOString(),
    source: "google-photos-takeout",
    trips: tripDrafts,
  });

  return {
    batch,
    activityCoords,
    stats: {
      totalRecords: records.length,
      skippedNoLocationOrAlbum,
      skippedHomeRadius,
      skippedSmallClusters,
      tripsGenerated: tripDrafts.length,
    },
  };
}
