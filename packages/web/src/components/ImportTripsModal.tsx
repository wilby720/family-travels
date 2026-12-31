import { useState, type ChangeEvent } from "react";
import { CheckCircle2, FileJson, Sparkles, Upload, X } from "lucide-react";
import {
  tripImportBatchSchema,
  type TravelGroup,
  type TripDraft,
} from "@family-travels/contracts";
import { formatTripDateRange } from "../lib/dates";

interface ImportTripsModalProps {
  group: TravelGroup;
  existingImportHashes: Set<string>;
  onImport: (
    drafts: TripDraft[],
  ) => Promise<{ imported: number; skippedDuplicates: number }>;
  onClose: () => void;
}

interface ReviewItem {
  draft: TripDraft;
  selected: boolean;
  isDuplicate: boolean;
}

export function ImportTripsModal({
  group,
  existingImportHashes,
  onImport,
  onClose,
}: ImportTripsModalProps) {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skippedDuplicates: number;
  } | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = tripImportBatchSchema.parse(json);

      setItems(
        parsed.trips.map((draft) => {
          const isDuplicate = Boolean(
            draft.importHash && existingImportHashes.has(draft.importHash),
          );
          return {
            draft,
            selected: !isDuplicate,
            isDuplicate,
          };
        }),
      );
    } catch (err: unknown) {
      setItems([]);
      setError(
        err instanceof Error
          ? `Invalid seed file: ${err.message}`
          : "Could not parse JSON file.",
      );
    }
  }

  function updateItem(index: number, patch: Partial<ReviewItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function updateDraft(index: number, patch: Partial<TripDraft>) {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, draft: { ...item.draft, ...patch } } : item,
      ),
    );
  }

  const selectedCount = items.filter((i) => i.selected).length;

  async function handleConfirmImport() {
    const chosen = items.filter((i) => i.selected).map((i) => i.draft);
    if (chosen.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const summary = await onImport(chosen);
      setResult(summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
      <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-700" />
            <h2 className="text-lg font-semibold text-stone-900">
              Import Trips into &ldquo;{group.name}&rdquo;
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {result ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-teal-700 mx-auto" />
              <h3 className="text-lg font-semibold text-stone-900">
                Import Complete
              </h3>
              <p className="text-sm text-stone-600">
                Imported <strong>{result.imported}</strong>{" "}
                {result.imported === 1 ? "trip" : "trips"} into{" "}
                <strong>{group.name}</strong>
                {result.skippedDuplicates > 0
                  ? ` (${result.skippedDuplicates} duplicates skipped)`
                  : ""}
                .
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-5 py-2 cursor-pointer"
              >
                View Timeline
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 text-xs text-stone-600 space-y-2">
                <p>
                  Run the local Google Photos Takeout harvester to turn your
                  Takeout metadata into a reviewable{" "}
                  <code className="bg-stone-200/70 px-1 py-0.5 rounded">
                    seed-trips.json
                  </code>{" "}
                  file without uploading your raw photos:
                </p>
                <pre className="bg-stone-900 text-stone-100 rounded-lg p-2.5 overflow-x-auto text-[11px]">
                  bun run harvest -- --input ~/Downloads/Takeout --home-lat 39.7392 --home-lng -104.9903 --out seed-trips.json
                </pre>
              </div>

              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 hover:border-teal-600 bg-stone-50/50 p-6 cursor-pointer transition-colors">
                <FileJson className="h-7 w-7 text-stone-400 mb-2" />
                <span className="text-sm font-medium text-stone-800">
                  {fileName ? fileName : "Choose seed-trips.json file"}
                </span>
                <span className="text-xs text-stone-400 mt-0.5">
                  Validated locally against the TypeSpec contract before import
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              {items.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>
                      Found <strong>{items.length}</strong> candidate trips (
                      {selectedCount} selected)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const allSelected = selectedCount === items.length;
                        setItems((prev) =>
                          prev.map((item) => ({
                            ...item,
                            selected: !allSelected && !item.isDuplicate,
                          })),
                        );
                      }}
                      className="text-teal-700 hover:underline font-medium cursor-pointer"
                    >
                      Toggle non-duplicates
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((item, idx) => (
                      <div
                        key={item.draft.importHash || idx}
                        className={`rounded-xl border p-3.5 space-y-2 ${
                          item.selected
                            ? "border-teal-200 bg-teal-50/20"
                            : "border-stone-200 bg-stone-50/60 opacity-70"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              updateItem(idx, { selected: e.target.checked })
                            }
                            className="mt-1 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
                          />
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <input
                                type="text"
                                value={item.draft.title}
                                onChange={(e) =>
                                  updateDraft(idx, { title: e.target.value })
                                }
                                className="font-medium text-sm text-stone-900 bg-white border border-stone-200 rounded-lg px-2.5 py-1 flex-1 min-w-[200px]"
                              />
                              <span className="text-xs text-stone-500">
                                {formatTripDateRange(
                                  item.draft.startDate,
                                  item.draft.endDate,
                                )}
                              </span>
                              {item.isDuplicate && (
                                <span className="text-[10px] font-semibold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                                  Already Imported
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={item.draft.locationName}
                                onChange={(e) =>
                                  updateDraft(idx, {
                                    locationName: e.target.value,
                                  })
                                }
                                placeholder="Location name"
                                className="text-xs bg-white border border-stone-200 rounded-lg px-2.5 py-1.5"
                              />
                              <input
                                type="url"
                                value={item.draft.albumUrl || ""}
                                onChange={(e) =>
                                  updateDraft(idx, {
                                    albumUrl: e.target.value || undefined,
                                  })
                                }
                                placeholder="Optional Google Photos album link"
                                className="text-xs bg-white border border-stone-200 rounded-lg px-2.5 py-1.5"
                              />
                            </div>

                            {item.draft.activities.length > 0 && (
                              <div className="text-[11px] text-stone-500">
                                {item.draft.activities.length} clustered{" "}
                                {item.draft.activities.length === 1
                                  ? "activity"
                                  : "activities"}
                                :{" "}
                                {item.draft.activities
                                  .slice(0, 3)
                                  .map((a) => a.title)
                                  .join(" · ")}
                                {item.draft.activities.length > 3 ? " ..." : ""}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {!result && (
          <div className="px-6 py-4 border-t border-stone-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-2 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={importing || selectedCount === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {importing
                ? "Importing..."
                : `Import ${selectedCount} ${selectedCount === 1 ? "Trip" : "Trips"}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
