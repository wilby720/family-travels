import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import {
  normalizeEmail,
  tripDraftSchema,
  type Activity,
  type Trip,
  type TripDraft,
} from "@family-travels/contracts";
import { db } from "../lib/firebase";

function toIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return undefined;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? stripUndefined(item as Record<string, unknown>)
          : item,
      );
    } else if (value && typeof value === "object" && !(value instanceof Timestamp)) {
      result[key] = stripUndefined(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

export function subscribeToGroupTrips(
  groupId: string,
  onData: (trips: Trip[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, "groups", groupId, "trips"),
    orderBy("startDate", "desc"),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const trips: Trip[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          groupId,
          title: String(data.title || "Untitled Trip"),
          startDate: String(data.startDate || ""),
          endDate: String(data.endDate || data.startDate || ""),
          locationName: String(data.locationName || ""),
          latitude: typeof data.latitude === "number" ? data.latitude : undefined,
          longitude: typeof data.longitude === "number" ? data.longitude : undefined,
          summary: data.summary || undefined,
          albumUrl: data.albumUrl || undefined,
          tags: Array.isArray(data.tags) ? data.tags : [],
          activities: Array.isArray(data.activities)
            ? (data.activities as Activity[])
            : [],
          source:
            data.source === "google-photos-takeout"
              ? "google-photos-takeout"
              : "manual",
          importHash: data.importHash || undefined,
          createdByEmail: String(data.createdByEmail || ""),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(trips);
    },
    (err) => onError(err),
  );
}

export async function saveTrip(
  groupId: string,
  rawDraft: unknown,
  actorRawEmail: string,
  existingTripId?: string,
): Promise<string> {
  const draft = tripDraftSchema.parse(rawDraft);
  const actorEmail = normalizeEmail(actorRawEmail);
  const cleanData = stripUndefined(draft as unknown as Record<string, unknown>);

  if (existingTripId) {
    await updateDoc(doc(db, "groups", groupId, "trips", existingTripId), {
      ...cleanData,
      updatedAt: serverTimestamp(),
    });
    return existingTripId;
  }

  const ref = await addDoc(collection(db, "groups", groupId, "trips"), {
    ...cleanData,
    createdByEmail: actorEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteTrip(groupId: string, tripId: string): Promise<void> {
  await deleteDoc(doc(db, "groups", groupId, "trips", tripId));
}

export async function importTripsBatch(
  groupId: string,
  drafts: TripDraft[],
  actorRawEmail: string,
  existingImportHashes: Set<string>,
): Promise<{ imported: number; skippedDuplicates: number }> {
  const actorEmail = normalizeEmail(actorRawEmail);
  const toImport: TripDraft[] = [];
  let skippedDuplicates = 0;

  for (const raw of drafts) {
    const validated = tripDraftSchema.parse(raw);
    if (validated.importHash && existingImportHashes.has(validated.importHash)) {
      skippedDuplicates++;
      continue;
    }
    if (validated.importHash) {
      existingImportHashes.add(validated.importHash);
    }
    toImport.push(validated);
  }

  // Firestore writeBatch supports up to 500 writes per batch
  const CHUNK_SIZE = 400;
  const tripsCol = collection(db, "groups", groupId, "trips");

  for (let i = 0; i < toImport.length; i += CHUNK_SIZE) {
    const chunk = toImport.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const draft of chunk) {
      const ref = doc(tripsCol);
      const cleanData = stripUndefined(draft as unknown as Record<string, unknown>);
      batch.set(ref, {
        ...cleanData,
        createdByEmail: actorEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  return { imported: toImport.length, skippedDuplicates };
}
