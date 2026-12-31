import { useState, type FormEvent } from "react";
import { Crown, LogOut, Trash2, UserPlus, X } from "lucide-react";
import { normalizeEmail, type TravelGroup } from "@family-travels/contracts";
import {
  createGroup,
  deleteGroup,
  inviteMemberToGroup,
  leaveGroup,
  removeMemberFromGroup,
} from "../services/groups";

interface GroupModalProps {
  mode: "create" | "manage";
  userEmail: string;
  group: TravelGroup | null;
  onGroupCreated: (groupId: string) => void;
  onGroupDeletedOrLeft: () => void;
  onClose: () => void;
}

export function GroupModal({
  mode,
  userEmail,
  group,
  onGroupCreated,
  onGroupDeletedOrLeft,
  onClose,
}: GroupModalProps) {
  const me = normalizeEmail(userEmail);

  // Create form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [initialInvites, setInitialInvites] = useState("");

  // Manage form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteAsOwner, setInviteAsOwner] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isOwner = Boolean(group && group.ownerEmails.includes(me));

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const inviteList = initialInvites
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const id = await createGroup(
        {
          name,
          description: description || undefined,
          initialInviteEmails: inviteList,
        },
        me,
      );
      onGroupCreated(id);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create group.");
    } finally {
      setBusy(false);
    }
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!group) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const { email } = await inviteMemberToGroup(
        group.id,
        inviteEmail,
        me,
        inviteAsOwner,
      );
      setInviteEmail("");
      setInviteAsOwner(false);
      setNotice(
        `Invited ${email}. They can now sign in with Google and access "${group.name}".`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not invite member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(targetEmail: string) {
    if (!group) return;
    if (!confirm(`Remove ${targetEmail} from "${group.name}"?`)) return;
    setError(null);
    setBusy(true);
    try {
      await removeMemberFromGroup(group, targetEmail);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not remove member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (!group) return;
    if (!confirm(`Leave "${group.name}"? You will need a new invite to rejoin.`))
      return;
    setError(null);
    setBusy(true);
    try {
      await leaveGroup(group.id, me);
      onGroupDeletedOrLeft();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not leave group.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGroup() {
    if (!group) return;
    if (
      !confirm(
        `Delete "${group.name}"? Group access will be removed for all members.`,
      )
    ) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await deleteGroup(group.id);
      onGroupDeletedOrLeft();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <h2 className="text-lg font-semibold text-stone-900">
            {mode === "create"
              ? "Create Private Travel Group"
              : `${group?.name || "Group"} — Members`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2.5 text-xs text-teal-800">
              {notice}
            </div>
          )}

          {mode === "create" ? (
            <form onSubmit={handleCreate} className="space-y-4">
              <p className="text-xs text-stone-500 leading-relaxed">
                Groups are strictly isolated. Only the Google accounts you
                invite to this group will be able to see it or its trips.
              </p>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Group Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Wilber Family or Alex & Jordan"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Our family vacations and road trips"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Invite Google Emails (optional, comma-separated)
                </label>
                <input
                  type="text"
                  value={initialInvites}
                  onChange={(e) => setInitialInvites(e.target.value)}
                  placeholder="shana@gmail.com, kid1@gmail.com"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Invited Google accounts are automatically approved to sign in
                  and will only see this group.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-2 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 cursor-pointer"
                >
                  {busy ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          ) : group ? (
            <>
              {isOwner && (
                <form
                  onSubmit={handleInvite}
                  className="rounded-xl bg-stone-50 border border-stone-200/80 p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-teal-700" />
                    Invite a Google Account
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="flex-1 rounded-lg bg-white border border-stone-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-medium px-3.5 py-1.5 cursor-pointer"
                    >
                      Invite
                    </button>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inviteAsOwner}
                      onChange={(e) => setInviteAsOwner(e.target.checked)}
                      className="rounded border-stone-300 text-teal-700 focus:ring-teal-600"
                    />
                    Make co-owner (can invite/remove members)
                  </label>
                </form>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                  Members ({group.memberEmails.length})
                </h3>
                <ul className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                  {group.memberEmails.map((email) => {
                    const memberIsOwner = group.ownerEmails.includes(email);
                    const isSelf = email === me;
                    return (
                      <li
                        key={email}
                        className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-white"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate text-stone-800">
                            {email}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold uppercase bg-stone-100 text-stone-500 px-1.5 py-0.5 rounded">
                              You
                            </span>
                          )}
                          {memberIsOwner && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold uppercase bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded">
                              <Crown className="h-2.5 w-2.5" />
                              Owner
                            </span>
                          )}
                        </div>
                        {isOwner && !isSelf && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveMember(email)}
                            className="text-xs text-stone-400 hover:text-red-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                {!isOwner ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLeave}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-800 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Leave Group
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteGroup}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-800 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Group
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-1.5 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
