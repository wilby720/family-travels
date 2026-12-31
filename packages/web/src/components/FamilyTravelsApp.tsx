import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { FolderPlus } from "lucide-react";
import type {
  AllowlistEntry,
  Trip,
  TripDraft,
} from "@family-travels/contracts";
import { auth, googleProvider, isEmulatorMode } from "../lib/firebase";
import { getMyAllowlistEntry } from "../services/allowlist";
import {
  subscribeToMyGroups,
  type GroupWithSyncState,
} from "../services/groups";
import {
  deleteTrip,
  importTripsBatch,
  saveTrip,
  subscribeToGroupTrips,
} from "../services/trips";
import { AccessPendingScreen } from "./AccessPendingScreen";
import { AdminModal } from "./AdminModal";
import { GroupModal } from "./GroupModal";
import { Header } from "./Header";
import { ImportTripsModal } from "./ImportTripsModal";
import { LoginScreen } from "./LoginScreen";
import { TimelineView } from "./TimelineView";
import { TripFormModal } from "./TripFormModal";

const ACTIVE_GROUP_KEY = "family-travels:active-group";

export function FamilyTravelsApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [allowlistLoading, setAllowlistLoading] = useState(false);
  const [allowlistEntry, setAllowlistEntry] = useState<AllowlistEntry | null>(
    null,
  );

  const [groups, setGroups] = useState<GroupWithSyncState[]>([]);
  const [groupsLoaded, setGroupsLoaded] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Modals
  const [groupModalMode, setGroupModalMode] = useState<
    "create" | "manage" | null
  >(null);
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const checkAllowlist = useCallback(async (email: string) => {
    setAllowlistLoading(true);
    setBannerError(null);
    try {
      const entry = await getMyAllowlistEntry(email);
      setAllowlistEntry(entry);
    } catch (err: unknown) {
      setAllowlistEntry(null);
      setBannerError(
        err instanceof Error ? err.message : "Could not verify access.",
      );
    } finally {
      setAllowlistLoading(false);
    }
  }, []);

  useEffect(() => {
    void getRedirectResult(auth).catch((err: unknown) => {
      setAuthError(
        err instanceof Error ? err.message : "Google Sign-In redirect failed.",
      );
    });
    return onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setActiveGroupId(null);
      setBannerError(null);
      if (firebaseUser?.email) {
        void checkAllowlist(firebaseUser.email);
      } else {
        setAllowlistEntry(null);
        setGroups([]);
        setGroupsLoaded(false);
        setTrips([]);
      }
    });
  }, [checkAllowlist]);

  // Subscribe to groups once user is verified on allowlist
  useEffect(() => {
    if (!user?.email || !allowlistEntry) return;
    setGroupsLoaded(false);
    return subscribeToMyGroups(
      user.email,
      (nextGroups) => {
        setGroups(nextGroups);
        setGroupsLoaded(true);
        setActiveGroupId((prev) => {
          if (prev && nextGroups.some((g) => g.id === prev)) return prev;
          const stored = localStorage.getItem(ACTIVE_GROUP_KEY);
          if (stored && nextGroups.some((g) => g.id === stored)) return stored;
          return nextGroups[0]?.id || null;
        });
      },
      (err) => {
        setBannerError(err.message);
        setGroupsLoaded(true);
      },
    );
  }, [user?.email, allowlistEntry]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) || null,
    [groups, activeGroupId],
  );

  // Subscribe to trips only once activeGroup is confirmed synced on the Firestore server
  // (prevents a permission-denied race while a brand-new group's addDoc is still in flight)
  const syncedActiveGroupId = activeGroup?.isSynced ? activeGroup.id : null;
  useEffect(() => {
    if (!syncedActiveGroupId || !allowlistEntry) {
      setTrips([]);
      return;
    }
    localStorage.setItem(ACTIVE_GROUP_KEY, syncedActiveGroupId);
    setTripsLoading(true);
    setBannerError(null);
    return subscribeToGroupTrips(
      syncedActiveGroupId,
      (nextTrips) => {
        setTrips(nextTrips);
        setTripsLoading(false);
        setBannerError(null);
      },
      (err) => {
        setBannerError(err.message);
        setTripsLoading(false);
      },
    );
  }, [syncedActiveGroupId, allowlistEntry]);

  const existingImportHashes = useMemo(() => {
    const hashes = new Set<string>();
    for (const trip of trips) {
      if (trip.importHash) hashes.add(trip.importHash);
    }
    return hashes;
  }, [trips]);

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/popup-blocked") {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      setAuthError(
        err instanceof Error ? err.message : "Google Sign-In failed.",
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function handleEmulatorSignIn(email: string, displayName: string) {
    if (!isEmulatorMode) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      const normalized = email.trim().toLowerCase();
      const idToken = JSON.stringify({
        sub: `emu-${normalized}`,
        email: normalized,
        email_verified: true,
        name: displayName,
      });
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : "Emulator Sign-In failed.",
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleSaveTrip(draft: TripDraft, existingTripId?: string) {
    if (!activeGroup || !user?.email) return;
    await saveTrip(activeGroup.id, draft, user.email, existingTripId);
  }

  async function handleDeleteTrip(trip: Trip) {
    if (!activeGroup) return;
    if (!confirm(`Delete "${trip.title}" from ${activeGroup.name}?`)) return;
    await deleteTrip(activeGroup.id, trip.id);
  }

  async function handleImportBatch(drafts: TripDraft[]) {
    if (!activeGroup || !user?.email) {
      return { imported: 0, skippedDuplicates: 0 };
    }
    return importTripsBatch(
      activeGroup.id,
      drafts,
      user.email,
      new Set(existingImportHashes),
    );
  }

  if (!authReady || (user && allowlistLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-stone-500">
        Loading Family Travels...
      </div>
    );
  }

  if (!user || !user.email) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        onEmulatorSignIn={isEmulatorMode ? handleEmulatorSignIn : undefined}
        loading={signingIn}
        error={authError}
      />
    );
  }

  if (!allowlistEntry) {
    return (
      <AccessPendingScreen
        email={user.email}
        onRetry={() => void checkAllowlist(user.email!)}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Header
        userEmail={user.email}
        userName={user.displayName}
        isAdmin={allowlistEntry.isAdmin}
        groups={groups}
        activeGroup={activeGroup}
        onSelectGroup={(id) => setActiveGroupId(id)}
        onOpenNewGroup={() => setGroupModalMode("create")}
        onOpenManageGroup={() => setGroupModalMode("manage")}
        onOpenImport={() => setImportModalOpen(true)}
        onOpenAdmin={() => setAdminModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {bannerError && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
            {bannerError}
          </div>
        </div>
      )}

      {!groupsLoaded ? (
        <div className="py-20 text-center text-sm text-stone-500">
          Loading your groups...
        </div>
      ) : activeGroup ? (
        <TimelineView
          group={activeGroup}
          trips={trips}
          loading={tripsLoading}
          onAddTrip={() => {
            setEditingTrip(null);
            setTripModalOpen(true);
          }}
          onEditTrip={(trip) => {
            setEditingTrip(trip);
            setTripModalOpen(true);
          }}
          onDeleteTrip={handleDeleteTrip}
          onOpenImport={() => setImportModalOpen(true)}
        />
      ) : (
        <main className="max-w-lg mx-auto px-4 py-20 text-center">
          <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs">
            <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <FolderPlus className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold text-stone-900">
              Create Your First Travel Group
            </h1>
            <p className="text-sm text-stone-500 mt-2 mb-6">
              Set up a private group for your family, partner, or travel crew.
              You can create multiple separate groups anytime.
            </p>
            <button
              type="button"
              onClick={() => setGroupModalMode("create")}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-5 py-2.5 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              Create Group
            </button>
          </div>
        </main>
      )}

      {groupModalMode && (
        <GroupModal
          mode={groupModalMode}
          userEmail={user.email}
          group={activeGroup}
          onGroupCreated={(id) => setActiveGroupId(id)}
          onGroupDeletedOrLeft={() => setActiveGroupId(null)}
          onClose={() => setGroupModalMode(null)}
        />
      )}

      {tripModalOpen && activeGroup && (
        <TripFormModal
          existingTrip={editingTrip}
          onSave={handleSaveTrip}
          onClose={() => {
            setTripModalOpen(false);
            setEditingTrip(null);
          }}
        />
      )}

      {importModalOpen && activeGroup && (
        <ImportTripsModal
          group={activeGroup}
          existingImportHashes={existingImportHashes}
          onImport={handleImportBatch}
          onClose={() => setImportModalOpen(false)}
        />
      )}

      {adminModalOpen && allowlistEntry.isAdmin && (
        <AdminModal
          adminEmail={user.email}
          onClose={() => setAdminModalOpen(false)}
        />
      )}
    </div>
  );
}
