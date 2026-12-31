import { useEffect, useState, type FormEvent } from "react";
import { Shield, Trash2, UserPlus, X } from "lucide-react";
import { normalizeEmail, type AllowlistEntry } from "@family-travels/contracts";
import {
  ensureEmailAllowlisted,
  listAllowlist,
  removeAllowlistEntry,
} from "../services/allowlist";

interface AdminModalProps {
  adminEmail: string;
  onClose: () => void;
}

export function AdminModal({ adminEmail, onClose }: AdminModalProps) {
  const me = normalizeEmail(adminEmail);
  const [entries, setEntries] = useState<AllowlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setEntries(await listAllowlist());
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load allowlist.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await ensureEmailAllowlisted(newEmail, me, { isAdmin: newIsAdmin });
      setNewEmail("");
      setNewIsAdmin(false);
      await refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add email.");
    }
  }

  async function handleRemove(email: string) {
    if (email === me) return;
    if (!confirm(`Revoke site access for ${email}?`)) return;
    setError(null);
    try {
      await removeAllowlistEntry(email);
      await refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not remove email.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal-700" />
            <h2 className="text-lg font-semibold text-stone-900">
              Site Allowlist (Admin)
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

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <p className="text-xs text-stone-500 leading-relaxed">
            Site Admins manage who can sign in to the site. Private groups
            created by other members remain completely hidden from admins unless
            explicitly invited.
          </p>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={handleAdd}
            className="rounded-xl bg-stone-50 border border-stone-200/80 p-4 space-y-3"
          >
            <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5 text-teal-700" />
              Pre-approve a Google Account
            </div>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="flex-1 rounded-lg bg-white border border-stone-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="submit"
                className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium px-3.5 py-1.5 cursor-pointer"
              >
                Approve
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newIsAdmin}
                onChange={(e) => setNewIsAdmin(e.target.checked)}
                className="rounded border-stone-300 text-teal-700 focus:ring-teal-600"
              />
              Grant Site Admin privileges
            </label>
          </form>

          {loading ? (
            <div className="py-6 text-center text-xs text-stone-500">
              Loading approved accounts...
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {entries.map((entry) => (
                <li
                  key={entry.email}
                  className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-white gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-stone-800">
                        {entry.email}
                      </span>
                      {entry.isAdmin && (
                        <span className="text-[10px] font-semibold uppercase bg-teal-50 text-teal-800 px-1.5 py-0.5 rounded">
                          Admin
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Invited by {entry.invitedBy}
                    </div>
                  </div>
                  {entry.email !== me && (
                    <button
                      type="button"
                      onClick={() => handleRemove(entry.email)}
                      className="p-1 text-stone-400 hover:text-red-600 cursor-pointer"
                      title="Revoke site access"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
