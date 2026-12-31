import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import {
  emailSchema,
  normalizeEmail,
  type AllowlistEntry,
} from "@family-travels/contracts";
import { db } from "../lib/firebase";

function toIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return undefined;
}

export async function getMyAllowlistEntry(
  rawEmail: string,
): Promise<AllowlistEntry | null> {
  const email = normalizeEmail(rawEmail);
  const snap = await getDoc(doc(db, "allowlist", email));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    email: data.email || email,
    displayName: data.displayName || undefined,
    isAdmin: Boolean(data.isAdmin),
    invitedBy: data.invitedBy || "unknown",
    addedAt: toIsoString(data.addedAt),
  };
}

export async function listAllowlist(): Promise<AllowlistEntry[]> {
  const q = query(collection(db, "allowlist"), orderBy("email", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      email: data.email || d.id,
      displayName: data.displayName || undefined,
      isAdmin: Boolean(data.isAdmin),
      invitedBy: data.invitedBy || "unknown",
      addedAt: toIsoString(data.addedAt),
    };
  });
}

/**
 * Adds an email to /allowlist if it is not already present.
 * Non-admins can create non-admin entries; if the user is already allowlisted,
 * Firestore returns permission-denied on overwrite, which we handle gracefully.
 */
export async function ensureEmailAllowlisted(
  rawEmail: string,
  invitedByEmail: string,
  options?: { isAdmin?: boolean; displayName?: string },
): Promise<{ email: string; created: boolean }> {
  const email = emailSchema.parse(rawEmail);
  const inviter = normalizeEmail(invitedByEmail);

  const payload: Record<string, unknown> = {
    email,
    isAdmin: Boolean(options?.isAdmin),
    invitedBy: inviter,
    addedAt: serverTimestamp(),
  };
  if (options?.displayName?.trim()) {
    payload.displayName = options.displayName.trim();
  }

  try {
    await setDoc(doc(db, "allowlist", email), payload);
    return { email, created: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "permission-denied" && !options?.isAdmin) {
      // Document already exists on /allowlist — no action needed.
      return { email, created: false };
    }
    throw err;
  }
}

export async function removeAllowlistEntry(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  await deleteDoc(doc(db, "allowlist", email));
}
