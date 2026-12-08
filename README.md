# Caderno de Lógica

[![Test and deploy](https://github.com/mikaelopes/puzzle-games/actions/workflows/pages.yml/badge.svg)](https://github.com/mikaelopes/puzzle-games/actions/workflows/pages.yml)

Free logic puzzles in the browser, with no ads and no purchases. **Live:** https://mikaelopes.github.io/puzzle-games/ · **QA dashboard:** https://mikaelopes.github.io/puzzle-games/qa/

The app itself is in Brazilian Portuguese; the code, comments and documentation are in English.

| Game (id) | What it is |
|---|---|
| Sudoku (`sudoku`) | Classic 9×9, graded by the hardest technique required |
| Shikaku (`shikaku`) | Split the grid into rectangles whose areas match the numbers |
| Detetive (`detetive`) | Placement mystery on a house floor plan: rooms, people and clues |
| Palavras cruzadas (`cruzadas`) | Portuguese crosswords built from a word bank |
| Ligar os pontos (`caminho`) | One path through the numbers in order, covering every cell |
| Setas (`setas`) | Slide arrows off the board in an order where none collides |
| Rainhas (`rainhas`) | One queen per row, column and region; queens never touch |
| Sol e Lua (`sollua`) | Binary puzzle: balanced rows/columns, no triples, = and × signs |
| Nonograma (`nonograma`) | Fill cells from run clues to reveal a picture |
| Campo Minado (`minado`) | Minesweeper with no guessing: every board is solvable by logic from the opening |
| Kakuro (`kakuro`) | Cross sums: digits 1–9 add up to each clue with no repeats; givens only where the sums leave a choice |
| Pontes (`pontes`) | Connect islands with one or two non-crossing bridges so each has its number and all are linked |
| Batalha Naval (`naval`) | Find the hidden fleet from row and column counts; ships never touch, not even diagonally |
| Barracas (`barracas`) | Place one tent beside each tree from row and column counts; tents never touch |
| Contas (`contas`) | Calcudoku: a Latin square where every outlined cage reaches its target with its operation |
| Interruptores (`luzes`) | Lights out: each touch flips a light and its neighbours; only board sizes with a unique answer |
| Conexões (`conexoes`) | 16 words, 4 hidden groups of 4 |
| Criptograma (`criptograma`) | Brazilian proverbs under a letter substitution |
| Quente ou Frio (`quentefrio`) | Guess a secret word by its semantic "temperature" |
| Palavra Oculta (`oculta`) | Find a 4–7 letter word from per-letter colour feedback |
| Sete Letras (`letras`) | Spell words with seven letters, always using the centre one, to meet goals by word length |

- **Endless levels:** every puzzle is generated in the browser. Track levels use a fixed seed, so "Médio 7" is always the same puzzle.
- **Guaranteed unique solutions:** Sudoku and Shikaku only accept a puzzle a logical solver can finish without guessing. Detetive checks uniqueness by exhaustive search. Ligar os pontos, Rainhas, Sol e Lua, Nonograma and Campo Minado also only accept logically solvable puzzles, and their hints use the same engine.
- **Crossword clues:** ~1,100 words in three levels (~470 everyday words for Iniciante, ~390 and ~260 for the others),
  so the 12 levels of a tier repeat few words (a unit test keeps at least 80% of them different). Every clue points to
  one form of the answer: "(masc.)" or "(fem.)" when the gender could vary ("Da cor da neve (masc.)": BRANCO), "(pl.)"
  for plurals, and verbs in the infinitive. Tests check unique answers of 3-10 letters, clues that do not contain the
  answer, and no filtered word. The bank (`js/palavras.js`) loads when the crosswords open: a game lists such files in
  `need`, and the app fetches them before generating the first puzzle.
- **Own data:** Conexões has 56 Portuguese categories (wordplay in the higher tiers); Quente ou Frio uses ~300 words in 8 themes, with subgroups and tags that define the "distance" between words. Palavra Oculta draws from common 4–7 letter words (Brazilian Portuguese frequency list, without plurals, names or profanity) and accepts ~63k guesses (`js/oculta-ok.js`, loaded only when the game opens).
- **Word data and dictionary check:** Sete Letras answers are Palavra Oculta's words plus ~1,450 common words of 8+
  letters. Any other real word the player types counts too, checked against a ~210k-word dictionary (`js/letras-ok.js`, loaded
  only when the game opens): lexicon entries from several Portuguese dictionaries, every verb conjugation, and plurals
  and feminines attested in a corpus. Both files are built by `node tools/build-words.mjs <dir>` from
  [fserb/pt-br](https://github.com/fserb/pt-br) (MIT). The check is offline: nothing the player types leaves the device.
- **Sensitive words** (`js/filtro.js`): two levels. Offensive words (profanity, slurs, explicit terms) are never an
  answer and earn nothing when typed. Sensitive topics (serious illness such as AIDS/HIV, violence, death, drugs, hate,
  sexuality) are never an answer in Palavra Oculta or Sete Letras, but a player who types one still gets credit for a
  real word. Unit and property tests check that no answer list or generated puzzle contains a filtered word.
- **Sete Letras goals:** a level asks for a few words by length, whichever they are: one hard word (6+ or 7+ letters,
  or the one that uses all seven letters in the top tiers), some medium (5+) and some easy (4+) ones, from 6 words in
  Iniciante to 16 in Mestre. Meeting them wins the stars and stops the clock; the player then finishes or keeps
  looking. Every word beyond the goals is a bonus, and the end screen lists every answer, found or missed. The
  generator only accepts letters whose common words can meet the goals with room to spare.
- **Extra points and free hints:** bonus words in Sete Letras earn extra points (their usual score: 1 for 4 letters,
  one per letter above that, +7 for all seven letters). Extra points add up across games; every 50 (`XP_PER_HINT` in `js/app.js`)
  buy a free hint, usable in any game, that does not cost a star. Earned points (`xp`, best per puzzle) and spent free
  hints (`fh`) are part of the synced progress.
- **Help when a player is stuck:** after 60 seconds without touching the game (120 for the second time), or three
  moves in a row that contradict the solution, the game's own hint shows up on its own, marked "Sugestão grátis": it
  does not cost a star. At most two per puzzle, none in the tutorial practice, never on top of a hint already on
  screen. Mistakes are counted by games that know their solution (`wrong()`: Sudoku, Ligar os pontos, Rainhas, Sol e
  Lua, Nonograma, Kakuro, Contas, Cruzadas, Barracas, Batalha Naval, Pontes, Shikaku); the pause works in every game.
  Thresholds: `NUDGE` in `js/app.js`.
- **Lessons and teaching hints:** each game has short lessons; hints say where to look and which technique applies before revealing anything.
- **Progress:** 5 tiers × 12 levels per game, stars (3 without hints), a daily challenge, autosave.

## First time in a game

The home screen lists the games first; the daily challenges come after them, and achievements after that, folded.
Per-game numbers (levels, stars, best time per tier, the last seven daily challenges) live on each game's page.

Every way into a game whose tutorial the player has not seen yet (a level, the daily challenge, a friend's challenge
link, the "Aprender a jogar" button) first runs a three-step tutorial: the rules (the game's first lesson page), how to
win (the game's `win` text and the star rule), and a practice game on Iniciante 1 with a coach mark on the hint button.
Winning it counts as level 1 (a better earlier result is kept) and leads on to where the player was going; "Já sei
jogar" and "Pular treino" skip the rest of it. Every player sees it at least once per game, including players who
already had progress: their results stay, and the game page and home card say the tutorial is missing. The outcome is
stored as `tu` in the game's progress (1 finished, 2 skipped) and synced with the account.

## Keeping players coming back

- **Daily streak:** consecutive days with at least one daily challenge, in any game. One missed day per week is forgiven
  when the days around it were played. Shown on the home screen with the record.
- **Sharing:** the win dialog shares the result without spoilers (game, time, stars, hints, streak) through the phone's
  share sheet or the clipboard.
- **Challenge a friend:** the shared text ends with a link (`#vs/<game>/<tier>/<seed>/<time>/<stars>`) that opens exactly
  the same puzzle for the friend and compares both results at the end. Levels are generated from a seed, so the link is
  all it takes: nothing is stored on a server.
- **Achievements:** 14 goals (first page, explorer, stars, no hints, master levels, streaks, a marathon of every daily
  challenge in one day...), with progress meters on the home screen.

- **Journey:** each game has an endless path of phases on a map (key `j-<n>` in the progress record, with the tier
  played in `d`). The tier rises one step per chapter of 12 phases and then stays at the top, following a wave: harder
  peaks ("Desafio") and breathers ("Respiro"). After two phases in a row that cost hints (3 stars or fewer between them),
  the next phase comes one step easier ("Ajustada"). Each chapter ends on a peak with a chest worth one hint. A phase is
  labelled a peak or a breather only when its tier really differs from the chapter's. Levels by difficulty are endless
  too; the game page shows them 12 at a time.
- **Hints (💡):** the player starts with 5. Each hint costs one 💡 and, as before, lowers the stars (3 with none, 2 with
  up to two, 1 otherwise). 💡 come from experience points: every 50 is one hint. The first win of a level pays 10, 15 or
  25 points for 1, 2 or 3 stars (a replay pays only the difference); chests pay 50; the daily goal pays 100; each step
  of the weekly event pays 50, 100 and 150; extra Sete Letras words pay as before. Spent hints are listed in `fh`, so
  the balance is the same on every device. The automatic suggestion after a pause or a few mistakes stays free (at most
  two per puzzle). Losing or giving up shows the answer, so that puzzle is worth one star at most, even after restarting.
- **Relax mode:** the free-play section. Hints are unlimited and free, and nothing is counted: no stars, 💡, ranking,
  daily goal or event.
- **Daily goal and weekly event:** once a tutorial is done, the home screen shows a ring of 3 wins for the day and one of
  six rotating weekly events (some games only, perfect wins, different games...). Wins are kept per day in `wd`
  (`day|level` → best stars; merged by maximum). Journey, daily challenge and levels above the first tier count.
- **Ranking (opt-in):** players with an account can join with a nickname (`js/ranking.js`, loaded only on `#ranking` or
  after a win). Each win adds 10 points per star and 5 per difficulty step to the weekly ranking, which restarts every
  Monday, per game and in total; the daily challenge has its own ranking by stars, then time. Only the nickname and the
  points are public, and leaving deletes the entries. `firestore.rules` limits each write to one game worth at most
  50 points, no more often than every 10 seconds. Scores are still computed on the device, so a determined player could
  forge them within those limits; checking solutions on a server (Cloud Functions) would close that.

Streak and achievements are computed from the progress record (`js/conquistas.js`), so they follow the player across
devices through the existing account merge with no change to the data model or to `firestore.rules`.

No dependencies and no build step: open `index.html` or serve the folder (`python3 -m http.server`).

## Code layout

- `js/core.js`: seeded RNG, helpers, `Store` (all persistence goes through it) and the game registry.
- `js/<game>.js`: one file per game, registering `{id, name, tagline, accent, thumb, tiers, lessons, generate(tier, rng), play(el, puzzle, ctx)}`.
- `js/app.js`: screens, routing, timer, hints panel, win dialog.
- `js/catalogo.js`: generated by `npm run catalog` (tools/catalog.mjs). The home screen only loads this catalogue (name, tagline, accent, icon, tier names, lesson count and script list of each game); a game's own code, and the word lists it uses, download the first time it opens, and pointing at or focusing its card starts the download early. A unit test fails while the catalogue is out of date.
- `js/capas.js`: the illustrated covers on the home cards (`CDL.covers`), small inline SVGs coloured by CSS variables so they follow each game's accent and dark mode.

## Visual style ("Caderno ilustrado")

- Home cards show an illustrated cover with a strip of tape. The covers use only the Archivo font, so the home screen never downloads the handwriting font (checked by the performance suite).
- Inside the games, what the player writes uses the Caveat handwriting font (`--hand`): Sudoku digits, Kakuro, Contas and crossword letters. Printed clues and given numbers stay in Archivo.
- The selected Sudoku cell is marked like a highlighter, each board has a strip of tape, the Ligar os pontos line is slightly translucent like a marker, and the win dialog shows the stars as a stamp.
- `js/cloud.js`: sign-in and progress sync (see below).

Game ids and `localStorage` keys (`cdl:*`) are part of saved data and URLs, so they stay as they are even though they are Portuguese words.

## Public site and accounts

GitHub Pages publishes the site on every push to `main` (`.github/workflows/pages.yml`): it runs the tests, generates
`js/firebase-config.js` from the repository variables (`APIKEY`, `AUTHDOMAIN`, `PROJECTID`, `STORAGEBUCKET`,
`MESSAGINGSENDERID`, `APPID`, as Variables or Secrets) and deploys.

- **Signed out**, everything stays on the device (`localStorage`).
- **Signed in** (Google or email and password, via Firebase Auth), progress lives at `progress/{uid}` in Firestore.
  On sign-in the device progress is merged with the account: each level keeps the best result, lessons and daily
  challenges are unioned, and everything else (games in progress, preferences) keeps the newest version. After that, every change uploads by itself.
- The Firebase SDK is only downloaded when the player opens the sign-in dialog (or at startup if they signed in on this device before).
- `firestore.rules`: each player can read and write only their own document.
- Without a config (as in the copy that runs inside Claude), sign-in does not show.

### Firebase setup (once)

1. Authentication → Sign-in method: enable Google and Email/Password.
2. Authentication → Settings → Authorized domains: add `mikaelopes.github.io`.
3. Firestore Database → Rules: paste `firestore.rules` and publish.
4. GitHub → Settings → Pages → Source: **GitHub Actions**.

## Testing

Every push and pull request runs the whole suite in GitHub Actions; the site is only deployed from `main` when everything passes.

| Layer | Command | What it proves |
|---|---|---|
| Unit | `npm run test:unit` | Merge rules on known cases; every game generates every tier in time; word lists (filter, dictionary, crossword bank rules and variety) |
| Property-based ([fast-check](https://fast-check.dev)) | `npm run test:property` | Invariants over thousands of random inputs (below) |
| Golden levels | part of `test:property` | Track levels never change silently |
| Security rules | `npm run test:rules` | `firestore.rules` on the real Firestore emulator |
| Account end to end | `npm run test:account` | The real Firebase SDK in Chromium against the Auth + Firestore emulators |
| Solver bot | `npm run test:e2e` | A browser wins a level of every game using only the hints, on desktop and a phone |
| Accessibility ([axe-core](https://github.com/dequelabs/axe-core)) | `npm run test:e2e` | WCAG 2.1 A/AA on every screen, light and dark mode |
| Engagement features | `npm run test:e2e` | Streak, sharing, achievements and challenge links, end to end |
| First-time tutorial | `npm run test:e2e` | Home order, the tutorial in front of every way into a game until it has been seen, skipping, existing players see it once, per-game stats, axe on every step |
| Stuck helper | `npm run test:e2e` | A minute without moves, or three wrong moves in a row, brings a free suggestion; the hint count stays at zero |
| Sete Letras goals and free hints | `npm run test:e2e` | Any words meet the goals, bonus words earn extra points, the end screen lists every word; a rare word counts; free hints keep all 3 stars |
| Performance budgets | `npm run test:e2e` | Home download size, what the home screen must not load, time to a playable board |

`npm test` runs the first three (Node only). Rules and account tests need Java 21 for the Firestore emulator; `firebase emulators:exec` starts and stops the emulators around the run. The browser suites use [Playwright Test](https://playwright.dev) (`npx playwright install chromium` once).

### Property-based tests

- **Streak and achievements** (`tests/property/streak.test.mjs`): a streak is never longer than the days played,
  playing today adds exactly one day, splitting the same days across games changes nothing, and solving more never takes
  an achievement away.
- **Progress merge** (`tests/property/merge.test.mjs`): `mergeProg` is commutative, associative and idempotent;
  it never loses a level, a star, a lesson or a daily challenge, and keeps the best result. The document merge lets the
  newest change win (deletions included), and **two devices and the server converge after syncing in any order**.
  Merged documents always fit the limits `firestore.rules` enforces.
- **Generators** (`tests/property/generators.test.mjs`): the same seed always builds the same puzzle, and each game's
  contract holds for random seeds, using the game's own solver as the oracle: exactly one solution (Sudoku, Rainhas,
  Ligar os pontos, Detetive), solvable by logic without guessing (Sudoku, Shikaku, Rainhas, Sol e Lua, Nonograma),
  no one-cell or overlapping arrows and always clearable (Setas), a safe opening and no guessing (Campo Minado), a valid substitution (Criptograma).
  `FC_RUNS=50 npm run test:property` runs a deeper search.

Bugs these tests found, now fixed:

1. Two devices with identical progress serialised it with keys in a different order, so each sync looked like a change and
   devices would keep rewriting the cloud document. The merge now emits sorted keys.
2. When both sides changed the same key in the same millisecond, the tie went to "the local side", so each device kept its
   own value and they never converged. Ties are now broken by content.
3. Up to a third of the hardest Setas boards contained one-cell arrows. Splitting stuck arrows no longer produces them,
   and a board with one is only accepted as a last resort (none in 750 sampled boards per tier).

### Golden levels

`tests/property/golden.json` fingerprints a sample of track levels per game. If a generator change alters them while the
game's `ver` stays the same, the test fails: players' games in progress would load onto a different board. For an
intentional change, bump `ver` in the game's `register()` call and run `npm run golden:update`.

### Security rules

`firestore.rules` only lets a signed-in player read, write or delete `progress/{their uid}`, rejects listing the
collection, and validates the document shape: only `d`, `t` and `at`, maps of bounded size, and `at` equal to the
server time. The rules tests (`tests/rules/`) started as failing tests: the first version of the rules let a player
store any fields (for example `isAdmin: true`) in their own document.

After all tests pass on `main`, CI deploys `firestore.rules` to the real project (`rules` job) before deploying the site,
so production always runs the rules the emulator tests checked. It uses a service account limited to
**Firebase Rules Admin** and **Firebase Viewer**, stored as the `FIREBASE_SERVICE_ACCOUNT` repository secret;
without the secret the job only warns.

### Account end to end

`tests/account.emulator.e2e.cjs` serves the site, points the real Firebase SDK at the emulators and drives two browser
"devices": create an account (weak password refused), automatic upload of progress already on the device and of new
wins, sign-in on a second device with a wrong then right password, merge of both devices, pull on the first device,
session kept across reloads, and a password reset that reaches the Auth emulator.

### Browser suites and the QA dashboard

`tests/e2e/` runs on a desktop viewport and on a Pixel 7, with no retries (a flaky test is a bug to fix, not to retry):

- **Solver bot** (`solve.spec.mjs`): opens a level, presses "Dica" and accepts each suggestion until the win screen,
  for every game (two tiers on desktop, one on the phone). Any uncaught error or console error fails the test. Detetive
  ends with an accusation, so the bot reads the culprit the last hint highlights on the floor plan.
- **Accessibility** (`a11y.spec.mjs`): axe-core with the WCAG 2.1 A and AA rules on the home screen and, for each game,
  its page, first lesson, play screen and hint state, in light and dark mode. Known exceptions would go in `ALLOW` with
  a reason; there are none. Its first run found and fixed: three game colours below 4.5:1 contrast in light mode, a
  Sudoku board marked as an ARIA grid without rows, grey text on the highlighted crossword clue, and crossword cells
  whose accessible name did not match their visible letter.
- **Performance budgets** (`perf.spec.mjs`): the home screen downloads at most 600 KB (uncompressed) and is on screen within 1.5 s; it
  never loads the 390 KB guess list of Palavra Oculta, the 590 KB dictionary of Sete Letras, the crossword bank or, signed out, the Firebase SDK; a level of each game's hardest
  tier is playable within 2.5 s. These run as their own Playwright project after the others, one at a time, so CPU
  contention from parallel tests does not skew the timings.

`npm run qa:dashboard` turns `qa-report/results.json` into `qa-report/index.html`: matrices per game for the bot and
accessibility, and each performance metric against its budget. CI publishes it at
[`/qa`](https://mikaelopes.github.io/puzzle-games/qa/) with the full Playwright report, and keeps it as a build artifact
when a test fails.
