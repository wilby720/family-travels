import { useState, type FormEvent } from "react";
import { Compass, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { isEmulatorMode } from "../lib/firebase";

interface LoginScreenProps {
  onSignIn: () => void;
  onEmulatorSignIn?: (email: string, displayName: string) => void;
  loading: boolean;
  error: string | null;
}

const PRESET_EMULATOR_ACCOUNTS = [
  { email: "jwilber@gmail.com", name: "Jeff Wilber", label: "Jeff (Admin)" },
  { email: "shana@gmail.com", name: "Shana Wilber", label: "Shana" },
  { email: "kid1@gmail.com", name: "Kid 1", label: "Kid 1" },
  { email: "partner@gmail.com", name: "Partner", label: "Kid 1's Partner" },
  { email: "stranger@gmail.com", name: "Stranger", label: "Uninvited User" },
];

export function LoginScreen({
  onSignIn,
  onEmulatorSignIn,
  loading,
  error,
}: LoginScreenProps) {
  const [customEmail, setCustomEmail] = useState("");

  function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = customEmail.trim().toLowerCase();
    if (!cleaned || !onEmulatorSignIn) return;
    onEmulatorSignIn(cleaned, cleaned.split("@")[0]);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-gradient-to-b from-stone-100 via-stone-50 to-teal-50/40">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-stone-200/80 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
            <Compass className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-stone-900">
              Family Travels
            </h1>
            <p className="text-xs text-stone-500">
              Private travel timeline &amp; memories
            </p>
          </div>
        </div>

        <p className="text-sm text-stone-600 leading-relaxed mb-6">
          Sign in with your approved Google account to view and add trips,
          activities, and shared photo albums within your private groups.
        </p>

        {error && (
          <div className="mb-5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-medium text-sm px-4 py-3 transition-colors cursor-pointer"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.76 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.5s4.01 9.3 8.97 9.3c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.14-1.93z"
            />
          </svg>
          {loading ? "Signing in..." : "Sign in with Google"}
        </button>

        {isEmulatorMode && onEmulatorSignIn && (
          <div className="mt-5 rounded-xl bg-amber-50/80 border border-amber-200 p-4 space-y-3">
            <div className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" />
              Local Emulator Quick Sign-In
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_EMULATOR_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={loading}
                  onClick={() => onEmulatorSignIn(acct.email, acct.name)}
                  className="rounded-lg bg-white hover:bg-amber-100/70 border border-amber-200 text-amber-950 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
                >
                  {acct.label}
                </button>
              ))}
            </div>
            <form onSubmit={handleCustomSubmit} className="flex gap-1.5">
              <input
                type="email"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                placeholder="Or any test email..."
                className="flex-1 rounded-lg bg-white border border-amber-200 px-2.5 py-1.5 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={loading || !customEmail.trim()}
                className="rounded-lg bg-amber-800 hover:bg-amber-900 disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 cursor-pointer"
              >
                Go
              </button>
            </form>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            Invite-only allowlist
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Isolated private groups
          </span>
        </div>
      </div>
    </div>
  );
}
