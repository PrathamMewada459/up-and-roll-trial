# Problem & Solution Tracker (Prioritized by Impact & Fix Speed)

Audited on **2026-11-29** against `upnroll` (100-player seed, multi-match judge concurrency, tie/overtime, undo, admin result correction, and Vercel deployment checks).

---

## Priority Matrix

| ID | Priority | Quick Win? | Area | Status |
|---|---|---|---|---|
| **PS-01** | **P0 — Critical** | Yes (~15 min) | Judge Console explicit winner override on Submission / DQ / Stoppage / Withdrawal | **Fixed & Verified** |
| **PS-02** | **P1 — High** | Yes (~10 min) | `LIVE` & `DELAYED` matches disappearing from `/admin/events/[id]/matches` | **Fixed & Verified** |
| **PS-03** | **P1 — High** | Yes (~10 min) | `undoScoreEvent` leaving stale `provisionalWinnerRegistrationId` in DB | **Fixed & Verified** |
| **PS-04** | **P1 — High** | Yes (~5 min, Ops) | Live Vercel Admin login failing (no admin seeded in Atlas yet) | **Documented (Ops)** |
| **PS-05** | **P2 — Medium** | Yes (~15 min) | No dedicated `REFEREE_DECISION` / overtime outcome on tied matches | **Backlog** |
| **PS-06** | **P2 — Medium** | Medium (~30 min) | Rankings wait for outbox cron or manual Admin recalculate after finalization | **Backlog** |
| **PS-07** | **P3 — Low** | N/A | Large video files (`78–96 MB`) & `seed-demo.ts` legacy division metadata | **Backlog** |

---

## Detailed Breakdown & Solutions

### [PS-01] P0 — Judge Console Forces Point Leader as Winner on Submission / DQ / Stoppage / Withdrawal
- **Where:** `frontend/src/features/judge/scoring-console.tsx` (lines 338–366)
- **Problem:**
  When an outcome has `requiresExplicitWinner: true` (`SUBMISSION`, `DQ`, `REF_STOPPAGE`, `WITHDRAWAL`), the UI ran:
  ```ts
  const winner = needsWinner && props.provisionalWinnerId ? props.provisionalWinnerId : null;
  ```
  If Corner A was ahead on points (`provisionalWinnerId` set) and Corner B won by Submission (or Corner A was disqualified), clicking **Submission** bypassed any corner prompt and silently finalized **Corner A** as the winner.
- **Quick Solution:**
  Never auto-select `provisionalWinnerId` for `requiresExplicitWinner` outcomes. Clicking any explicit-winner outcome opens an inline 2-corner confirmation picker (`Confirm Corner A` / `Confirm Corner B` / `Cancel`) so the judge always chooses the true winner.

### [PS-02] P1 — `LIVE` & `DELAYED` Matches Vanish From `/admin/events/[id]/matches`
- **Where:** `frontend/src/app/(admin)/admin/events/[id]/matches/page.tsx` (lines 19, 79) and `backend/services/matchService.ts` (line 48)
- **Problem:**
  - `UPCOMING_STATUSES` only included `PENDING` and `SCHEDULED`, and `COMPLETED_STATUSES` only included `COMPLETED` and `BYE`.
  - As soon as a judge awards 1 point, `match.status` changes to `"LIVE"` (`scoringService.ts`), causing the match to disappear from **both** tabs on the admin matches page and blocking `recordMatchResult` (which only accepted `"SCHEDULED"`).
- **Quick Solution:**
  Include `"LIVE"` and `"DELAYED"` in `UPCOMING_STATUSES` (with `"LIVE"` / `"DELAYED"` matches also eligible for admin result recording in `matchService.ts` and `matches/page.tsx`).

### [PS-03] P1 — `undoScoreEvent` Leaves `provisionalWinnerRegistrationId` Stale in MongoDB
- **Where:** `backend/services/scoringService.ts` (lines 260–271)
- **Problem:**
  Reproduced in testing: after awarding points to A (`provisionalWinnerRegistrationId = A`) and clicking **Undo** back to `0–0`, `undoScoreEvent` reverted `scoreA`/`scoreB` but did not recompute `provisionalWinnerRegistrationId` or `provisionalResultMethod`, leaving the previous leader saved in MongoDB.
- **Quick Solution:**
  Load the event's `scoringRules` inside `undoScoreEvent` and recompute `provisionalWinnerFromScores(...)` before saving the match document, matching `applyScoreEvent`.

---

### [PS-04] P1 (Ops) — Admin Login Fails on Live Vercel Site
- **Where:** Vercel Environment Variables + MongoDB Atlas (`cluster0.v5dg2li.mongodb.net/upnroll`)
- **Problem:**
  `scripts/create-admin.ts` only ran against local MongoDB (`127.0.0.1:27017`). Atlas has no admin user yet, and Vercel needs real `MONGODB_URI` (without `CI=true`), `STORAGE_DRIVER=gridfs`, and all 5 `SMTP_*` variables.
- **Quick Solution:**
  Fill `<db_username>` and `<db_password>` in `frontend/.env.service`, copy those values into Vercel Environment Variables, allow `0.0.0.0/0` in Atlas Network Access, and run `npm run create-admin:prod`.

### [PS-05] P2 (Backlog) — Dedicated `REFEREE_DECISION` / Overtime Outcome
- **Where:** `backend/services/divisionTaxonomy.ts` (`noGiTournamentScoringRules`)
- **Problem:**
  Tied matches (`2–2`) properly block `POINTS` finalization (`"Scores are tied; a tie-break outcome is required."`), and rules text mentions tiebreaker criteria (`Activity | Positional Control | Submission Attempts`), but `noGiTournamentScoringRules().outcomes` has no explicit `REFEREE_DECISION` button.
- **Solution:**
  Add `{ code: "REFEREE_DECISION", label: "Referee decision", requiresExplicitWinner: true }` to `noGiTournamentScoringRules().outcomes` when ready to update event scoring rules.

### [PS-06] P2 (Backlog) — Rankings Update Cadence After Match Finalization
- **Where:** `backend/services/scoringService.ts` (line 467) & `backend/services/outboxService.ts`
- **Problem:**
  Finalizing a match enqueues `RANKINGS_RECALC` into `OutboxJob`; if the outbox cron isn't running frequently (Vercel Hobby runs daily at `00:00 UTC`), `/rankings` waits until cron runs or an admin clicks **Recalculate** in `/admin/rankings`.
- **Solution:**
  Enable `.github/workflows/process-outbox.yml` on fight day (every 5 minutes) or run `recalculateRankingsSystem()` inline on finalization if immediate public leaderboard updates are desired without cron.

### [PS-07] P3 (Backlog) — Large Video Assets & Legacy Seed Script
- **Where:** `frontend/public/Fighting/*.MP4` (`92–96 MB`), `frontend/public/Videos/IMG_7263.MP4_2.mp4` (`78 MB`), `scripts/seed-demo.ts`
- **Problem:**
  Video assets exceed GitHub's 50 MB recommended file warning (still under 100 MB hard limit); `scripts/seed-demo.ts` creates legacy division names without `gender`/`weightBand`/`experienceLevel` metadata (`seed-event.ts` should be preferred).
- **Solution:**
  Keep using `scripts/seed-event.ts` for canonical divisions/rules; optionally move large MP4s to Git LFS or external CDN later.
