# Family Travels

Private, invite-only website for tracking family travel history, vacations, and activities in a clean chronological timeline — designed to run for **\$0/month** on the **Firebase Spark Plan** (no credit card required).

## Architecture

- **Language & Runtime**: TypeScript + [Bun](https://bun.sh) workspaces
- **Contracts**: [TypeSpec](https://typespec.io) (`packages/contracts/main.tsp`) -> OpenAPI 3.0 -> generated TypeScript types & Zod schemas
- **Frontend**: [Astro](https://astro.build) (`output: 'static'`) + React interactive islands + Tailwind CSS (`packages/web`)
- **Backend & Security**: Firebase Hosting + Firebase Auth (Google Sign-In) + Cloud Firestore with strict server-side `firestore.rules`
  - **Member-driven invites**: Any approved member can invite a new Google account directly into a group.
  - **Strict group isolation**: Users (including Site Admins) can only ever see groups where their email is listed in `memberEmails`.
- **Photos**: Google Photos Shared Album links attached to trips & activities (\$0 storage cost).
- **Historical Seeding**: Local Bun CLI (`packages/harvester`) that scans Google Photos Takeout `.json` / `.supplemental-metadata.json` GPS & timestamp metadata without uploading raw photos.

## Local Development (Firebase Emulators)

1. **Install dependencies & generate TypeSpec contracts**:
   ```bash
   bun install
   bun run codegen
   ```

2. **Start the local Firebase Emulators** (Terminal 1):
   ```bash
   bun run emulators
   ```

3. **Seed the base admin account (`jwilber@gmail.com`) into the local Firestore Emulator** (Terminal 2):
   ```bash
   bun run seed:emulator
   ```

4. **Start the Astro dev server** (Terminal 2):
   ```bash
   bun run dev
   ```
   Open http://localhost:4321 and click **Sign in with Google** — the local Auth Emulator lets you add and switch between multiple test Google accounts (`jwilber@gmail.com`, family members, a kid's partner, or an uninvited account) to test group isolation offline.

## Automated Tests

- **Firestore Security Rules** (allowlist, member invites, privilege escalation prevention, strict cross-group isolation):
  ```bash
  PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore "bun test tests/firestore.rules.test.ts"
  ```
- **Google Photos Takeout Harvester**:
  ```bash
  bun run test:harvester
  ```
- **Full TypeSpec Codegen & Static Build**:
  ```bash
  bun run build
  ```

## Harvesting Past Trips from Google Photos Takeout

1. Export your **Google Photos** library via [Google Takeout](https://takeout.google.com) and unzip locally.
2. Run the local harvester CLI (scans metadata JSON only — raw photos never leave your computer):
   ```bash
   bun run harvest -- \
     --input ~/Downloads/Takeout \
     --home-lat 39.7392 \
     --home-lng -104.9903 \
     --home-radius-km 40 \
     --out seed-trips.json
   ```
3. Open **Family Travels**, select your target group, click **Import**, and choose `seed-trips.json` to preview, edit titles, attach Google Photos shared album links, and import with automatic duplicate detection.

## First-Time Production Deploy Checklist (`family-travels-wilby720`)

Before running your first production deploy to Firebase Hosting:
1. Open the [Firebase Console](https://console.firebase.google.com/project/family-travels-wilby720/overview):
   - **Authentication -> Sign-in method**: Enable **Google**.
   - **Firestore Database -> Create database**: Create the default database in **Production mode**.
   - **Firestore Database -> Data**: Create document `/allowlist/jwilber@gmail.com` with fields:
     - `email`: `"jwilber@gmail.com"` (string)
     - `isAdmin`: `true` (boolean)
     - `invitedBy`: `"bootstrap"` (string)
2. Create `packages/web/.env.production` (or set `PUBLIC_USE_EMULATORS=false`) with your Firebase web config from `packages/web/.env.local`.
3. Deploy rules and static site:
   ```bash
   bun run deploy
   ```
