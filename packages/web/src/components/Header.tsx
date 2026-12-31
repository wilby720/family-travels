import {
  Compass,
  FolderPlus,
  LogOut,
  Shield,
  Upload,
  Users,
} from "lucide-react";
import type { TravelGroup } from "@family-travels/contracts";
import { isEmulatorMode } from "../lib/firebase";

interface HeaderProps {
  userEmail: string;
  userName: string | null;
  isAdmin: boolean;
  groups: TravelGroup[];
  activeGroup: TravelGroup | null;
  onSelectGroup: (groupId: string) => void;
  onOpenNewGroup: () => void;
  onOpenManageGroup: () => void;
  onOpenImport: () => void;
  onOpenAdmin: () => void;
  onSignOut: () => void;
}

export function Header({
  userEmail,
  userName,
  isAdmin,
  groups,
  activeGroup,
  onSelectGroup,
  onOpenNewGroup,
  onOpenManageGroup,
  onOpenImport,
  onOpenAdmin,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-stone-200">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Compass className="h-5 w-5" />
          </div>
          <div className="hidden sm:block leading-tight">
            <div className="font-semibold text-sm text-stone-900 tracking-tight">
              Family Travels
            </div>
            {isEmulatorMode && (
              <span className="text-[10px] font-medium uppercase tracking-wider text-amber-700">
                Emulator
              </span>
            )}
          </div>

          <div className="h-6 w-px bg-stone-200 hidden sm:block mx-1" />

          {/* Group Switcher */}
          <div className="relative flex items-center gap-1.5 min-w-0">
            {groups.length > 0 ? (
              <select
                aria-label="Select travel group"
                value={activeGroup?.id || ""}
                onChange={(e) => onSelectGroup(e.target.value)}
                className="bg-stone-100 hover:bg-stone-200/70 text-stone-900 text-sm font-medium rounded-lg px-3 py-1.5 max-w-[200px] sm:max-w-[250px] truncate transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.memberEmails.length})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-stone-500">No groups yet</span>
            )}

            <button
              type="button"
              onClick={onOpenNewGroup}
              title="Create new private group"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">New Group</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {activeGroup && (
            <>
              <button
                type="button"
                onClick={onOpenManageGroup}
                title="Group members & invites"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Members</span>
              </button>
              <button
                type="button"
                onClick={onOpenImport}
                title="Import Google Photos Takeout seed JSON"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Import</span>
              </button>
            </>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Site allowlist administration"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium px-2.5 py-1.5 transition-colors cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden md:inline">Admin</span>
            </button>
          )}

          <div className="h-5 w-px bg-stone-200 mx-0.5" />

          <div className="flex items-center gap-2">
            <span
              className="hidden lg:inline text-xs text-stone-500 max-w-[160px] truncate"
              title={userEmail}
            >
              {userName || userEmail}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              title={`Sign out (${userEmail})`}
              className="inline-flex items-center justify-center rounded-lg p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
