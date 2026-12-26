# Match scoreboard mockup

The original design mockup of the admin match screen. The working version is `frontend/src/features/matches/live-scoreboard.tsx`, opened from **Start match** on an event's matches page.

Open `index.html` in a browser. Press **Start match** to open the timer and scoreboard.

- Points follow `noGiTournamentScoringRules()` in `backend/services/divisionTaxonomy.ts`
- Penalties take 1 point from the penalised fighter
- Submission button for each corner
- Editable names and custom match length
- Ting every second for the last 30 seconds, twice a second for the last 10
- Sound, shake and confetti effects (vibration works only on devices that support it)

Scores in this mockup are held in the page and reset on reload. The working version saves them to the database.
