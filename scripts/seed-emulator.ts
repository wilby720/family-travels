/**
 * Seeds the local Firebase Firestore Emulator with the bootstrap admin account
 * (jwilber@gmail.com) and optional sample data so local dev works immediately.
 *
 * Usage:
 *   bun run seed:emulator
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "family-travels-wilby720";
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const BASE_ADMIN_EMAIL = (process.env.BASE_ADMIN_EMAIL || "jwilber@gmail.com")
  .trim()
  .toLowerCase();

async function upsertDoc(path: string, fields: Record<string, unknown>) {
  const url = `http://${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      // "owner" bearer token bypasses security rules inside the local emulator only
      Authorization: "Bearer owner",
    },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to seed ${path}: ${res.status} ${text}`);
  }
}

const nowIso = new Date().toISOString();

await upsertDoc(`allowlist/${encodeURIComponent(BASE_ADMIN_EMAIL)}`, {
  email: { stringValue: BASE_ADMIN_EMAIL },
  displayName: { stringValue: "Jeff Wilber" },
  isAdmin: { booleanValue: true },
  invitedBy: { stringValue: "bootstrap" },
  addedAt: { timestampValue: nowIso },
});

console.log(
  `✅ Seeded base admin "${BASE_ADMIN_EMAIL}" into Firestore Emulator (${FIRESTORE_HOST}, project ${PROJECT_ID}).`,
);
