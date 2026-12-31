import { useMemo, useState } from "react";
import { Compass, Plus, Search, Upload, X } from "lucide-react";
import type { TravelGroup, Trip } from "@family-travels/contracts";
import { getYearFromIso } from "../lib/dates";
import { TripCard } from "./TripCard";

interface TimelineViewProps {
  group: TravelGroup;
  trips: Trip[];
  loading: boolean;
  onAddTrip: () => void;
  onEditTrip: (trip: Trip) => void;
  onDeleteTrip: (trip: Trip) => void;
  onOpenImport: () => void;
}

export function TimelineView({
  group,
  trips,
  loading,
  onAddTrip,
  onEditTrip,
  onDeleteTrip,
  onOpenImport,
}: TimelineViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trip of trips) {
      for (const tag of trip.tags) {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((trip) => {
      if (activeTag && !trip.tags.includes(activeTag)) return false;
      if (!q) return true;
      const haystack = [
        trip.title,
        trip.locationName,
        trip.summary || "",
        trip.startDate,
        ...trip.tags,
        ...trip.activities.flatMap((a) => [a.title, a.location || "", a.notes || ""]),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [trips, searchQuery, activeTag]);

  const groupedByYear = useMemo(() => {
    const map = new Map<string, Trip[]>();
    for (const trip of filteredTrips) {
      const year = getYearFromIso(trip.startDate);
      const list = map.get(year) || [];
      list.push(trip);
      map.set(year, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredTrips]);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      {/* Group hero header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            {group.name}
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            {group.description
              ? group.description
              : `${trips.length} ${trips.length === 1 ? "trip" : "trips"} recorded across ${group.memberEmails.length} ${group.memberEmails.length === 1 ? "member" : "members"}`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTrip}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-4 py-2.5 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Trip
        </button>
      </div>

      {/* Search, tags, and year quick-jump */}
      {trips.length > 0 && (
        <div className="mb-8 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search destinations, trips, activities..."
                className="w-full rounded-xl bg-white border border-stone-200 pl-10 pr-9 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {groupedByYear.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {groupedByYear.map(([year]) => (
                  <a
                    key={year}
                    href={`#year-${year}`}
                    className="rounded-lg bg-white border border-stone-200 hover:border-teal-600 hover:text-teal-800 text-stone-600 text-xs font-medium px-2.5 py-2 transition-colors shrink-0"
                  >
                    {year}
                  </a>
                ))}
              </div>
            )}
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`text-xs font-medium rounded-full px-3 py-1 transition-colors cursor-pointer ${
                  activeTag === null
                    ? "bg-stone-900 text-white"
                    : "bg-stone-200/70 text-stone-700 hover:bg-stone-200"
                }`}
              >
                All
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setActiveTag((prev) => (prev === tag ? null : tag))
                  }
                  className={`text-xs font-medium rounded-full px-3 py-1 transition-colors cursor-pointer ${
                    activeTag === tag
                      ? "bg-teal-700 text-white"
                      : "bg-stone-200/70 text-stone-700 hover:bg-stone-200"
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Timeline content */}
      {loading ? (
        <div className="py-16 text-center text-sm text-stone-500">
          Loading timeline...
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Compass className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-stone-900">
            Start your {group.name} timeline
          </h2>
          <p className="text-sm text-stone-500 max-w-md mx-auto mt-1 mb-6">
            Add your first vacation or day trip manually, or import candidate
            trips harvested from Google Photos Takeout.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddTrip}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add First Trip
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Import from Google Photos
            </button>
          </div>
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">
          No trips match your current filter.
        </div>
      ) : (
        <div className="space-y-10">
          {groupedByYear.map(([year, yearTrips]) => (
            <section key={year} id={`year-${year}`} className="scroll-mt-24">
              <div className="flex items-center gap-3 mb-5">
                <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                  {year}
                </h2>
                <span className="text-xs font-medium text-stone-400">
                  {yearTrips.length} {yearTrips.length === 1 ? "trip" : "trips"}
                </span>
                <div className="h-px flex-1 bg-stone-200" />
              </div>

              <div>
                {yearTrips.map((trip) => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    onEdit={onEditTrip}
                    onDelete={onDeleteTrip}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
