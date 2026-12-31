import { describe, expect, it } from "bun:test";
import type { TripImportBatch } from "@family-travels/contracts";
import {
  enrichTripsWithPlaceNames,
  formatNominatimPlace,
  type PlaceResolver,
} from "./geocode";

describe("Reverse Geocoding & Place Name Enrichment", () => {
  it("formats US places with state abbreviations and POI spot names", () => {
    const place = formatNominatimPlace({
      name: "Fremont Street Experience",
      address: {
        tourism: "Fremont Street Experience",
        city: "Las Vegas",
        state: "Nevada",
        country: "United States",
        country_code: "us",
      },
    });
    expect(place).toEqual({
      cityRegion: "Las Vegas, NV",
      spotName: "Fremont Street Experience",
    });
  });

  it("formats international places with country names", () => {
    const place = formatNominatimPlace({
      name: "Colosseum",
      address: {
        historic: "Colosseum",
        city: "Rome",
        state: "Lazio",
        country: "Italy",
        country_code: "it",
      },
    });
    expect(place).toEqual({
      cityRegion: "Rome, Lazio, Italy",
      spotName: "Colosseum",
    });
  });

  it("replaces generic Stop near coords while preserving user captions", async () => {
    const batch: TripImportBatch = {
      version: "1",
      generatedAt: "2026-12-31T00:00:00Z",
      source: "google-photos-takeout",
      trips: [
        {
          title: "Trip to Jersey City",
          startDate: "2014-05-18",
          endDate: "2014-05-20",
          locationName: "Trip to Jersey City (40.75° N, 73.99° W)",
          latitude: 40.75,
          longitude: -73.99,
          tags: ["photos-seed"],
          source: "google-photos-takeout",
          importHash: "hash-jc",
          activities: [
            {
              id: "act-1",
              title: "Stop near 40.72° N, 74.03° W",
              date: "2014-05-18",
              location: "40.72° N, 74.03° W",
              notes: "2 photos captured",
            },
            {
              id: "act-2",
              title: "Photo taken while running across Manhattan Bridge",
              date: "2014-05-19",
              location: "40.71° N, 73.99° W",
              notes: "1 photo captured",
            },
          ],
        },
      ],
    };

    const coords = new Map<string, { lat: number; lng: number }>([
      ["hash-jc:act-1", { lat: 40.72, lng: -74.03 }],
      ["hash-jc:act-2", { lat: 40.71, lng: -73.99 }],
    ]);

    const fakeResolver: PlaceResolver = async (lat) => {
      if (Math.abs(lat - 40.75) < 0.005) {
        return { cityRegion: "New York, NY" };
      }
      if (Math.abs(lat - 40.72) < 0.005) {
        return { cityRegion: "Jersey City, NJ", spotName: "Exchange Place" };
      }
      return { cityRegion: "New York, NY", spotName: "Manhattan Bridge" };
    };

    const enriched = await enrichTripsWithPlaceNames(batch, coords, fakeResolver);
    expect(enriched.trips[0].locationName).toBe("New York, NY");
    expect(enriched.trips[0].activities[0].title).toBe("Exchange Place");
    expect(enriched.trips[0].activities[0].location).toBe(
      "Exchange Place (Jersey City, NJ)",
    );
    // Preserves real photo caption!
    expect(enriched.trips[0].activities[1].title).toBe(
      "Photo taken while running across Manhattan Bridge",
    );
    expect(enriched.trips[0].activities[1].location).toBe(
      "Manhattan Bridge (New York, NY)",
    );
  });
});
