import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import {
  createGroupSchema,
  emailSchema,
  normalizeEmail,
  type TravelGroup,
} from "@family-travels/contracts";
import { db } from "../lib/firebase";
import { ensureEmailAllowlisted } from "./allowlist";

function toIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return undefined;
}

export interface GroupWithSyncState extends TravelGroup {
  isSynced: boolean;
}

export function subscribeToMyGroups(
  rawEmail: string,
  onData: (groups: GroupWithSyncState[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const email = normalizeEmail(rawEmail);
  const q = query(
    collection(db, "groups"),
    where("memberEmails", "array-contains", email),
  );

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const groups: GroupWithSyncState[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || "Untitled Group"),
            description: data.description || undefined,
            ownerEmails: Array.isArray(data.ownerEmails) ? data.ownerEmails : [],
            memberEmails: Array.isArray(data.memberEmails) ? data.memberEmails : [],
            createdByEmail: String(data.createdByEmail || ""),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
            isSynced: !d.metadata.hasPendingWrites,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(groups);
    },
    (err) => onError(err),
  );
}

export async function createGroup(
  input: { name: string; description?: string; initialInviteEmails?: string[] },
  creatorRawEmail: string,
): Promise<string> {
  const parsed = createGroupSchema.parse(input);
  const creatorEmail = normalizeEmail(creatorRawEmail);

  const validInvitees = Array.from(
    new Set(
      (input.initialInviteEmails || [])
        .map((e) => e.trim())
        .filter(Boolean)
        .map((e) => emailSchema.parse(e)),
    ),
  );

  const memberEmails = Array.from(new Set([creatorEmail, ...validInvitees]));

  const payload: Record<string, unknown> = {
    name: parsed.name,
    ownerEmails: [creatorEmail],
    memberEmails,
    createdByEmail: creatorEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (parsed.description) {
    payload.description = parsed.description;
  }

  const ref = await addDoc(collection(db, "groups"), payload);

  // Auto-allowlist any newly invited members so they can sign in right away
  for (const invitee of validInvitees) {
    if (invitee !== creatorEmail) {
      await ensureEmailAllowlisted(invitee, creatorEmail);
    }
  }

  return ref.id;
}

export async function inviteMemberToGroup(
  groupId: string,
  inviteeRawEmail: string,
  inviterRawEmail: string,
  asOwner = false,
): Promise<{ email: string }> {
  const inviteeEmail = emailSchema.parse(inviteeRawEmail);
  const inviterEmail = normalizeEmail(inviterRawEmail);

  const updatePayload: Record<string, unknown> = {
    memberEmails: arrayUnion(inviteeEmail),
    updatedAt: serverTimestamp(),
  };
  if (asOwner) {
    updatePayload.ownerEmails = arrayUnion(inviteeEmail);
  }

  await updateDoc(doc(db, "groups", groupId), updatePayload);
  await ensureEmailAllowlisted(inviteeEmail, inviterEmail);

  return { email: inviteeEmail };
}

export async function removeMemberFromGroup(
  group: TravelGroup,
  targetRawEmail: string,
): Promise<void> {
  const targetEmail = normalizeEmail(targetRawEmail);
  const remainingOwners = group.ownerEmails.filter((e) => e !== targetEmail);
  if (remainingOwners.length === 0) {
    throw new Error("A group must keep at least one owner.");
  }

  await updateDoc(doc(db, "groups", group.id), {
    memberEmails: arrayRemove(targetEmail),
    ownerEmails: arrayRemove(targetEmail),
    updatedAt: serverTimestamp(),
  });
}

export async function leaveGroup(
  groupId: string,
  myRawEmail: string,
): Promise<void> {
  const myEmail = normalizeEmail(myRawEmail);
  await updateDoc(doc(db, "groups", groupId), {
    memberEmails: arrayRemove(myEmail),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteGroup(groupId: string): Promise<void> {
  await deleteDoc(doc(db, "groups", groupId));
}
