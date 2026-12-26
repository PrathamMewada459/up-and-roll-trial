# Match scoreboard mockup

A design mockup of the admin match screen. It is not wired into the app.

Open `index.html` in a browser. Press **Start match** to open the timer and scoreboard.

- Points follow `noGiTournamentScoringRules()` in `backend/services/divisionTaxonomy.ts`
- Penalties take 1 point from the penalised fighter
- Submission button for each corner
- Editable names and custom match length
- Ting every second for the last 30 seconds, twice a second for the last 10
- Sound, shake and confetti effects (vibration works only on devices that support it)

Scores are held in the page and reset on reload.
