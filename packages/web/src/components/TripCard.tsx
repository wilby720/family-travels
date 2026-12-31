import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Images,
  MapPin,
  Pencil,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Trip } from "@family-travels/contracts";
import { formatTripDateRange, formatTripDuration } from "../lib/dates";

interface TripCardProps {
  trip: Trip;
  onEdit: (trip: Trip) => void;
  onDelete: (trip: Trip) => void;
}

export function TripCard({ trip, onEdit, onDelete }: TripCardProps) {
  const [expanded, setExpanded] = useState(trip.activities.length > 0 && trip.activities.length <= 4);

  const dateLabel = formatTripDateRange(trip.startDate, trip.endDate);
  const duration = formatTripDuration(trip.startDate, trip.endDate);

  return (
    <article className="relative pl-7 sm:pl-9 pb-8 last:pb-0 group">
      {/* Timeline vertical rail & dot */}
      <div
        className="absolute left-[7px] top-2 bottom-0 w-px bg-stone-200 group-last:bg-transparent"
        aria-hidden="true"
      />
      <div
        className="absolute left-0 top-2 h-[15px] w-[15px] rounded-full border-[3px] border-teal-700 bg-white shadow-xs"
        aria-hidden="true"
      />

      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs hover:shadow-md hover:border-stone-300/90 transition-all p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-1.5">
              <span className="inline-flex items-center gap-1 font-medium text-teal-800 bg-teal-50 border border-teal-100 rounded-full px-2.5 py-0.5">
                <Calendar className="h-3 w-3" />
                {dateLabel}
              </span>
              {duration && (
                <span className="text-stone-400">· {duration}</span>
              )}
              {trip.source === "google-photos-takeout" && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5"
                  title="Seeded from Google Photos Takeout"
                >
                  <Sparkles className="h-3 w-3" />
                  Photos Seed
                </span>
              )}
            </div>

            <h3 className="text-lg font-semibold text-stone-900 tracking-tight">
              {trip.title}
            </h3>

            <div className="mt-1 inline-flex items-center gap-1.5 text-sm text-stone-600">
              <MapPin className="h-4 w-4 text-stone-400 shrink-0" />
              <span>{trip.locationName}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {trip.albumUrl && (
              <a
                href={trip.albumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 hover:bg-teal-50 hover:text-teal-800 text-stone-700 text-xs font-medium px-2.5 py-1.5 transition-colors"
                title="Open Google Photos Shared Album"
              >
                <Images className="h-3.5 w-3.5" />
                <span>Photos</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onEdit(trip)}
              title="Edit trip"
              className="rounded-lg p-1.5 text-stone-400 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(trip)}
              title="Delete trip"
              className="rounded-lg p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {trip.summary && (
          <p className="mt-3 text-sm text-stone-600 leading-relaxed whitespace-pre-line">
            {trip.summary}
          </p>
        )}

        {trip.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {trip.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs font-medium text-stone-600 bg-stone-100 rounded-md px-2 py-0.5"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {trip.activities.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              Activities ({trip.activities.length})
            </button>

            {expanded && (
              <ul className="mt-3 space-y-2">
                {trip.activities.map((act) => (
                  <li
                    key={act.id}
                    className="rounded-xl bg-stone-50 border border-stone-100 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-stone-800">
                        {act.title}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        {act.date && <span>{act.date}</span>}
                        {act.albumUrl && (
                          <a
                            href={act.albumUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                          >
                            <Images className="h-3 w-3" />
                            Album
                          </a>
                        )}
                      </div>
                    </div>
                    {act.location && (
                      <div className="text-xs text-stone-500 mt-0.5">
                        {act.location}
                      </div>
                    )}
                    {act.notes && (
                      <p className="text-xs text-stone-600 mt-1 whitespace-pre-line">
                        {act.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
