# Changes Applied — Before, After & Verification

This folder records the exact surgical changes applied on **2026-11-29** to resolve the 3 high-priority bugs found during the 100-player & judge-panel audit.

---

## Summary of Changes

1. **`frontend/src/features/judge/scoring-console.tsx` (PS-01 · P0 Critical)**
   - **Why:** Clicking `Submission`, `Opponent disqualification`, `Referee stoppage`, or `Opponent withdrawal` while one fighter led on points silently finalized the point leader without asking the judge.
   - **What changed:** Removed the auto-pick of `provisionalWinnerId` for `requiresExplicitWinner` outcomes and added an explicit inline winner-selection step (`pendingOutcome` state) with buttons for Corner A, Corner B, and Cancel. Also disabled scoring, undo, and finalize controls once `status === "COMPLETED"`.

2. **`frontend/src/app/(admin)/admin/events/[id]/matches/page.tsx` & `backend/services/matchService.ts` (PS-02 · P1 High)**
   - **Why:** Once a judge recorded a point, `match.status` became `"LIVE"`, causing the match to disappear from both tabs of `/admin/events/[id]/matches` and preventing admins from recording results for `LIVE` or `DELAYED` matches.
   - **What changed:** Added `"LIVE"` and `"DELAYED"` to `UPCOMING_STATUSES` and `RECORDABLE_STATUSES` in the admin matches page, and updated `writeMatchResult` in `matchService.ts` to accept `"LIVE"` and `"DELAYED"` alongside `"SCHEDULED"`.

3. **`backend/services/scoringService.ts` (PS-03 · P1 High)**
   - **Why:** `undoScoreEvent` reverted `scoreA`/`scoreB` and `penaltiesA`/`penaltiesB`, but left `match.provisionalWinnerRegistrationId` and `match.provisionalResultMethod` stale in MongoDB.
   - **What changed:** Loaded the event's `scoringRules` inside `undoScoreEvent` and recomputed `provisionalWinnerFromScores(...)` before saving the match document.

---

## Before vs After (File by File)

### 1. `frontend/src/features/judge/scoring-console.tsx`

**Before:**
```tsx
{props.rules.outcomes.map((o) => {
  const needsWinner = o.requiresExplicitWinner;
  const winner = needsWinner && props.provisionalWinnerId ? props.provisionalWinnerId : null;
  return (
    <button
      ...
      disabled={busy || !props.rulesReady || (needsWinner && !winner && !props.registrationAId)}
      onClick={() => {
        if (needsWinner && !winner) {
          const pickA = window.confirm(
            `Winner: ${props.competitorAName}? Cancel for ${props.competitorBName}.`
          );
          const w = pickA ? props.registrationAId : props.registrationBId;
          ...
          finalize(o.code, w);
          return;
        }
        finalize(o.code, winner);
      }}
```

**After:**
```tsx
{props.rules.outcomes.map((o) => {
  const needsWinner = o.requiresExplicitWinner;
  const missingCompetitors = !props.registrationAId || !props.registrationBId;
  return (
    <button
      ...
      disabled={busy || isCompleted || !props.rulesReady || (needsWinner && missingCompetitors)}
      onClick={() => {
        if (needsWinner) {
          setPendingOutcome({ code: o.code, label: o.label });
          return;
        }
        setPendingOutcome(null);
        finalize(o.code, null);
      }}
```
Plus an explicit inline corner-picker card (`{competitorAName} (Corner A)` / `{competitorBName} (Corner B)` / `Cancel`) rendered when `pendingOutcome` is set, and `isCompleted` guards on point/penalty/undo buttons.

---

### 2. `frontend/src/app/(admin)/admin/events/[id]/matches/page.tsx` & `backend/services/matchService.ts`

**Before (`matches/page.tsx`):**
```ts
const UPCOMING_STATUSES = new Set(["PENDING", "SCHEDULED"]);
const COMPLETED_STATUSES = new Set(["COMPLETED", "BYE"]);
...
{m.status === "SCHEDULED" && m.competitorARegistrationId && m.competitorBRegistrationId ? (
  <MatchResultDialog ... mode="record" />
```

**After (`matches/page.tsx`):**
```ts
const UPCOMING_STATUSES = new Set(["PENDING", "SCHEDULED", "LIVE", "DELAYED"]);
const RECORDABLE_STATUSES = new Set(["SCHEDULED", "LIVE", "DELAYED"]);
const COMPLETED_STATUSES = new Set(["COMPLETED", "BYE"]);
...
{RECORDABLE_STATUSES.has(m.status) && m.competitorARegistrationId && m.competitorBRegistrationId ? (
  <MatchResultDialog ... mode="record" />
```

**Before (`backend/services/matchService.ts`):**
```ts
if (match.status !== "SCHEDULED") {
  throw new ConflictError("A result can only be recorded for a scheduled match with both competitors set.");
}
```

**After (`backend/services/matchService.ts`):**
```ts
if (match.status !== "SCHEDULED" && match.status !== "LIVE" && match.status !== "DELAYED") {
  throw new ConflictError("A result can only be recorded for an active or scheduled match with both competitors set.");
}
```

---

### 3. `backend/services/scoringService.ts` (`undoScoreEvent`)

**Before:**
```ts
    match.scoreEventSeq = nextSeq;
    match.scoreVersion = nextVersion;
    await match.save(sessionOpts(session));
```

**After:**
```ts
    match.scoreEventSeq = nextSeq;
    match.scoreVersion = nextVersion;

    const event = await bindSession(Event.findById(match.eventId), session).lean();
    const rules = rulesFromEvent(event ?? {});
    const provisional = provisionalWinnerFromScores({
      rules,
      scoreA: match.scoreA,
      scoreB: match.scoreB,
      registrationAId: match.competitorARegistrationId ? String(match.competitorARegistrationId) : null,
      registrationBId: match.competitorBRegistrationId ? String(match.competitorBRegistrationId) : null,
    });
    match.provisionalWinnerRegistrationId = provisional.registrationId as unknown as MatchDoc["provisionalWinnerRegistrationId"];
    match.provisionalResultMethod = provisional.method;

    await match.save(sessionOpts(session));
```

---

## Verification After Final Edit
- **TypeScript (`npx tsc --noEmit --pretty false`):** Passed (exit code `0`).
- **Vitest (`npm test`):** `47` test files passed (`239` tests passed), `1` integration file skipped (`8` skipped).
- **Live DB + Localhost Verification:**
  - Confirmed a match transitioning to `LIVE` remains visible on `/admin/events/[id]/matches` (`HTTP 200`, `showsLiveInAdminMatches: true`).
  - Confirmed `undoScoreEvent` back to `0–0` clears `provisionalWinnerRegistrationId` to `null` and `provisionalResultMethod` to `""`.
