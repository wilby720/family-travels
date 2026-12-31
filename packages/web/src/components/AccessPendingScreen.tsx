import { LogOut, MailWarning, RefreshCw } from "lucide-react";

interface AccessPendingScreenProps {
  email: string;
  onRetry: () => void;
  onSignOut: () => void;
}

export function AccessPendingScreen({
  email,
  onRetry,
  onSignOut,
}: AccessPendingScreenProps) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-stone-50">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-stone-200 p-8 text-center">
        <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
          <MailWarning className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold text-stone-900 mb-2">
          Invite Required
        </h1>
        <p className="text-sm text-stone-600 leading-relaxed mb-4">
          You are signed in as{" "}
          <span className="font-medium text-stone-900">{email}</span>, which is
          not on the approved member list yet.
        </p>
        <p className="text-xs text-stone-500 leading-relaxed mb-6">
          Ask any approved family member to invite your Google email into a
          group — once invited, click <strong>Check Again</strong> below.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Check Again
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
