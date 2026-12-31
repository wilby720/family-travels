import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { TripImportBatch } from "@family-travels/contracts";

export interface ResolvedPlace {
  cityRegion: string;
  spotName?: string;
}

export type PlaceResolver = (
  lat: number,
  lng: number,
) => Promise<ResolvedPlace | null>;

interface NominatimAddress {
  tourism?: string;
  leisure?: string;
  attraction?: string;
  historic?: string;
  natural?: string;
  park?: string;
  neighbourhood?: string;
  suburb?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
  country_code?: string;
}

export interface NominatimResponse {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

const US_STATE_ABBR: Record<string, string> = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

export function formatNominatimPlace(
  data: NominatimResponse,
): ResolvedPlace | null {
  const addr = data.address;
  if (!addr) {
    return data.name ? { cityRegion: data.name } : null;
  }

  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.hamlet ||
    addr.municipality ||
    addr.county;

  const isUS = addr.country_code?.toLowerCase() === "us";
  const stateLabel =
    addr.state && isUS ? US_STATE_ABBR[addr.state] || addr.state : addr.state;

  const regionParts: string[] = [];
  if (city) regionParts.push(city);
  if (stateLabel && stateLabel !== city) regionParts.push(stateLabel);
  if (!isUS && addr.country) regionParts.push(addr.country);

  const cityRegion =
    regionParts.join(", ") ||
    data.name ||
    data.display_name?.split(",").slice(0, 2).join(",").trim();

  if (!cityRegion) return null;

  const rawSpot =
    addr.tourism ||
    addr.attraction ||
    addr.park ||
    addr.leisure ||
    addr.historic ||
    addr.natural ||
    (data.name && data.name !== city && data.name !== addr.state
      ? data.name
      : undefined) ||
    addr.neighbourhood ||
    addr.suburb;

  const spotName =
    rawSpot && rawSpot.toLowerCase() !== city?.toLowerCase()
      ? rawSpot
      : undefined;

  return { cityRegion, spotName };
}

function coordCacheKey(lat: number, lng: number): string {
  // ~110m precision grid so nearby stops share cached lookups cleanly
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

export function createNominatimResolver(options?: {
  cachePath?: string;
  minDelayMs?: number;
}): {
  resolve: PlaceResolver;
  flushCache: () => Promise<void>;
  getNetworkCallCount: () => number;
} {
  const cachePath = options?.cachePath;
  const minDelayMs = options?.minDelayMs ?? 1100;
  let cacheLoaded = false;
  let cache: Record<string, ResolvedPlace | null> = {};
  let lastRequestAt = 0;
  let networkCalls = 0;

  async function ensureCacheLoaded() {
    if (cacheLoaded) return;
    cacheLoaded = true;
    if (!cachePath) return;
    try {
      const text = await readFile(cachePath, "utf8");
      cache = JSON.parse(text) as Record<string, ResolvedPlace | null>;
    } catch {
      cache = {};
    }
  }

  async function resolve(lat: number, lng: number): Promise<ResolvedPlace | null> {
    await ensureCacheLoaded();
    const key = coordCacheKey(lat, lng);
    if (key in cache) {
      return cache[key];
    }

    const waitMs = Math.max(0, lastRequestAt + minDelayMs - Date.now());
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }

    lastRequestAt = Date.now();
    networkCalls++;

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&zoom=16&addressdetails=1`;
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "FamilyTravelsHarvester/0.1 (local personal travel timeline)",
          Accept: "application/json",
          "Accept-Language": "en",
        },
      });
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as NominatimResponse;
      const place = formatNominatimPlace(data);
      cache[key] = place;
      return place;
    } catch {
      return null;
    }
  }

  async function flushCache() {
    if (!cachePath || networkCalls === 0) return;
    await mkdir(dirname(cachePath), { recursive: true });
    await writeFile(cachePath, JSON.stringify(cache, null, 2), "utf8");
  }

  return {
    resolve,
    flushCache,
    getNetworkCallCount: () => networkCalls,
  };
}

export async function enrichTripsWithPlaceNames(
  batch: TripImportBatch,
  activityCoords: Map<string, { lat: number; lng: number }>,
  resolver: PlaceResolver,
): Promise<TripImportBatch> {
  const enrichedTrips = [];

  for (const trip of batch.trips) {
    let locationName = trip.locationName;

    if (typeof trip.latitude === "number" && typeof trip.longitude === "number") {
      const tripPlace = await resolver(trip.latitude, trip.longitude);
      if (tripPlace) {
        locationName = tripPlace.cityRegion;
      }
    }

    const enrichedActivities = [];
    for (const act of trip.activities) {
      const key = `${trip.importHash || trip.startDate}:${act.id}`;
      const coords = activityCoords.get(key);
      if (!coords) {
        enrichedActivities.push(act);
        continue;
      }

      const place = await resolver(coords.lat, coords.lng);
      if (!place) {
        enrichedActivities.push(act);
        continue;
      }

      const isGenericStopTitle = act.title.startsWith("Stop near ");
      const friendlyLabel = place.spotName
        ? `${place.spotName} (${place.cityRegion})`
        : place.cityRegion;

      enrichedActivities.push({
        ...act,
        title: isGenericStopTitle ? place.spotName || place.cityRegion : act.title,
        location: friendlyLabel,
      });
    }

    enrichedTrips.push({
      ...trip,
      locationName,
      activities: enrichedActivities,
    });
  }

  return {
    ...batch,
    trips: enrichedTrips,
  };
}
