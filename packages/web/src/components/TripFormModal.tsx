import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { Activity, Trip, TripDraft } from "@family-travels/contracts";

interface TripFormModalProps {
  existingTrip: Trip | null;
  onSave: (draft: TripDraft, existingTripId?: string) => Promise<void>;
  onClose: () => void;
}

function makeActivityId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
}

export function TripFormModal({
  existingTrip,
  onSave,
  onClose,
}: TripFormModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState(existingTrip?.title || "");
  const [startDate, setStartDate] = useState(existingTrip?.startDate || today);
  const [endDate, setEndDate] = useState(existingTrip?.endDate || today);
  const [locationName, setLocationName] = useState(
    existingTrip?.locationName || "",
  );
  const [albumUrl, setAlbumUrl] = useState(existingTrip?.albumUrl || "");
  const [tagsText, setTagsText] = useState(
    existingTrip?.tags.join(", ") || "",
  );
  const [summary, setSummary] = useState(existingTrip?.summary || "");
  const [activities, setActivities] = useState<Activity[]>(
    existingTrip?.activities || [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addActivity() {
    setActivities((prev) => [
      ...prev,
      { id: makeActivityId(), title: "", date: startDate },
    ]);
  }

  function updateActivity(index: number, patch: Partial<Activity>) {
    setActivities((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function removeActivity(index: number) {
    setActivities((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const tags = Array.from(
        new Set(
          tagsText
            .split(",")
            .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
            .filter(Boolean),
        ),
      );

      const cleanedActivities = activities
        .filter((a) => a.title.trim().length > 0)
        .map((a) => ({
          id: a.id || makeActivityId(),
          title: a.title.trim(),
          date: a.date?.trim() || undefined,
          location: a.location?.trim() || undefined,
          notes: a.notes?.trim() || undefined,
          albumUrl: a.albumUrl?.trim() || undefined,
        }));

      const draft: TripDraft = {
        title: title.trim(),
        startDate,
        endDate,
        locationName: locationName.trim(),
        latitude: existingTrip?.latitude,
        longitude: existingTrip?.longitude,
        summary: summary.trim() || undefined,
        albumUrl: albumUrl.trim() || undefined,
        tags,
        activities: cleanedActivities,
        source: existingTrip?.source || "manual",
        importHash: existingTrip?.importHash,
      };

      await onSave(draft, existingTrip?.id);
      onClose();
    } catch (err: unknown) {
      if (err && typeof err === "object" && "issues" in err) {
        const issues = (err as { issues: Array<{ message: string }> }).issues;
        setError(issues.map((i) => i.message).join("; "));
      } else {
        setError(err instanceof Error ? err.message : "Could not save trip.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <h2 className="text-lg font-semibold text-stone-900">
            {existingTrip ? "Edit Trip" : "Add Trip"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto px-6 py-5 space-y-4 flex-1"
        >
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Trip Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Yellowstone Summer Road Trip"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value > endDate) setEndDate(e.target.value);
                }}
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Destination / Location *
              </label>
              <input
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g., Yellowstone National Park, WY"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="road-trip, national-park, summer"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Google Photos Shared Album Link
            </label>
            <input
              type="url"
              value={albumUrl}
              onChange={(e) => setAlbumUrl(e.target.value)}
              placeholder="https://photos.app.goo.gl/..."
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Summary / Highlights
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Memorable moments, where we stayed, who joined..."
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Activities section */}
          <div className="pt-2 border-t border-stone-100">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Activities ({activities.length})
              </span>
              <button
                type="button"
                onClick={addActivity}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Activity
              </button>
            </div>

            {activities.length === 0 ? (
              <p className="text-xs text-stone-400">
                Optional: list specific hikes, museums, restaurants, or day
                excursions experienced on this trip.
              </p>
            ) : (
              <div className="space-y-3">
                {activities.map((act, idx) => (
                  <div
                    key={act.id}
                    className="rounded-xl bg-stone-50 border border-stone-200/80 p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={act.title}
                        onChange={(e) =>
                          updateActivity(idx, { title: e.target.value })
                        }
                        placeholder="Activity title (e.g., Old Faithful Hike)"
                        className="flex-1 rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <input
                        type="date"
                        value={act.date || ""}
                        onChange={(e) =>
                          updateActivity(idx, { date: e.target.value })
                        }
                        className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => removeActivity(idx)}
                        className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer"
                        title="Remove activity"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={act.location || ""}
                        onChange={(e) =>
                          updateActivity(idx, { location: e.target.value })
                        }
                        placeholder="Location (optional)"
                        className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <input
                        type="url"
                        value={act.albumUrl || ""}
                        onChange={(e) =>
                          updateActivity(idx, { albumUrl: e.target.value })
                        }
                        placeholder="Photo link (optional)"
                        className="rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <input
                      type="text"
                      value={act.notes || ""}
                      onChange={(e) =>
                        updateActivity(idx, { notes: e.target.value })
                      }
                      placeholder="Quick note (optional)"
                      className="w-full rounded-lg bg-white border border-stone-200 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-2 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium px-5 py-2 transition-colors cursor-pointer"
            >
              {saving ? "Saving..." : existingTrip ? "Save Changes" : "Add Trip"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
