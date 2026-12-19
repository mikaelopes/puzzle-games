# Quebra-Cuca

[![Test and deploy](https://github.com/mikaelopes/puzzle-games/actions/workflows/pages.yml/badge.svg)](https://github.com/mikaelopes/puzzle-games/actions/workflows/pages.yml)

Quebra-Cuca (formerly Caderno de Lógica): free logic puzzles in the browser, with no ads and no purchases. **Live:** https://mikaelopes.github.io/puzzle-games/ · **QA dashboard:** https://mikaelopes.github.io/puzzle-games/qa/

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

## Features

- **Endless puzzles,** generated in the browser. The logic puzzles have a single solution, reachable without guessing.
- **School:** short lessons per game, and a first-time tutorial (rules, how to win, a practice game) that can be skipped.
- **Journey:** an endless path of phases per game. Difficulty rises each chapter of 12 phases, with harder peaks and
  breathers. Past the top tier it continues as Mestre+1, +2… with stricter stars. A hard phase makes the next one
  lighter. Each chapter ends with a chest, and the next one opens with 24 of its 36 stars.
- **Levels by difficulty:** endless numbered levels per tier. The first tier is free practice.
- **Daily challenge** per game, with a streak, plus a **daily goal** (3 new wins) and a rotating **weekly event**.
- **Relax mode:** a new puzzle at any unlocked tier, unlimited free hints, nothing counted.
- **Ranking (opt-in):** weekly and daily, by nickname, for players with an account.
- **Achievements, sharing and friend challenges** (a link to the same board).
- **Accounts (optional):** progress syncs across devices. Signed out, everything stays on the device.

## Rules of play

The numbers live in `js/rules.js`; the app's explanations and this list are written from them.

<!-- rules: generated from js/rules.js by npm run catalog -->
- **Stars:** ★★★ with no help and at most 2 mistakes (fewer at Mestre+); ★★ with at most 2 help and 5 mistakes; ★ for any win. A wrong cell counts as a mistake once it stays for 1.5 s; in Palavras cruzadas, Criptograma and Kakuro, only once its word or run is complete and stays so for 3 s, or another one is completed after it. Losing or giving up caps the puzzle at 1★.
- **Help (💡):** a clue 1, a check 1, showing a clue's answer 1 more, a whole answer 3. Players start with 10 and hold at most 60.
- **Earning 💡** (new wins only): a phase or level 1 (2 with ★★★, +1 at Mestre+), the first 3 daily challenges of a day +2, a chapter chest +5 (+3 if perfect), the daily goal +3, weekly event steps +3/+5/+10, one per 50 Sete Letras bonus points.
- **Stuck:** a free clue after 60 s without moves (once per puzzle, never in the daily challenge or Mestre+); out of hints, a journey phase can be swapped for a lighter one worth up to 2★.
- **Journey:** chapters of 12 phases; the next chapter opens with 24 of 36 stars. Replays bring a new puzzle. The first tier of the levels is free practice.
- **Daily goal:** 3 new wins. **Autocomplete:** in Sudoku, Kakuro, Contas, when the last 3 cells or fewer (2 in the first tier) are forced.
- **Ranking:** first wins of journey phases and daily challenges only: 10 per star, 15 per tier, 10 per Mestre+ level (at most 100 a game, 300 games a week).
<!-- /rules -->

## Code layout

- `js/core.js`: seeded RNG, helpers, `Store` (all persistence) and the game registry.
- `js/<game>.js`: one file per game, named in English (`tools/catalog.mjs` maps each game id to its file): `{id, name, tiers, lessons, generate(tier, rng), play(el, puzzle, ctx)}`.
- `js/app.js`: screens, routing, journey, rewards, hints and the win dialog.
- `js/catalog.js`: generated by `npm run catalog`; the home screen loads only this, and each game's code loads when it opens.
- `js/rules.js`: the rules of play (numbers) and every text that explains them.
- `js/covers.js`: illustrated covers. `js/achievements.js`: achievements and streak. `js/ranking.js`: ranking.
- `js/cloud.js`: sign-in and progress sync. `firestore.rules`: who may read and write what.

Code, file names and comments are in English; the interface is in pt-BR. Game ids, lesson ids and `localStorage` keys (`cdl:*`) are part of saved data, links and puzzle seeds, so they stay in Portuguese.

## Public site and accounts

Every push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/pages.yml`), generating
`js/firebase-config.js` from the repository variables (`APIKEY`, `AUTHDOMAIN`, `PROJECTID`, `STORAGEBUCKET`,
`MESSAGINGSENDERID`, `APPID`). CI also deploys `firestore.rules` with the `FIREBASE_SERVICE_ACCOUNT` secret. Without a
config, sign-in does not show.

Firebase setup (once): enable Google and Email/Password sign-in, add `mikaelopes.github.io` to the authorized domains,
and set GitHub Pages to deploy from GitHub Actions.

## Testing

| Command | What it covers |
|---|---|
| `npm test` | Unit, property-based ([fast-check](https://fast-check.dev)), anti-tampering, mutation and golden-level tests in Node |
| `npm run test:rules` | `firestore.rules` on the Firestore emulator |
| `npm run test:account` | Sign-in, sync and ranking with the real Firebase SDK against the emulators |
| `npm run test:e2e` | [Playwright](https://playwright.dev) on desktop and phone: a bot solves every game with hints, accessibility ([axe-core](https://github.com/dequelabs/axe-core)), features, tampering and performance budgets |

Techniques used:
- **Decision tables and boundary values:** stars and ranking points (`tests/property/rules.test.mjs`), Firestore limits, seeds at the ends of the range.
- **Properties:** with fast-check (merge, streaks, generators, rules).
- **Mutation testing:** of the star and ranking formulas; every mutant must be caught.
- **Metamorphic tests:** changing a rule changes its texts.
- **Cross-file consistency:** the client and `firestore.rules` share limits.
- **Anti-tampering** (`tests/property/tamper.test.mjs`, `tests/e2e/tamper.spec.mjs`, the rules tests): hostile or corrupted progress and account data (fuzzed), prototype keys, forged ranking scores and dates, forged challenge links and "Continuar", hostile addresses, and stored markup.

Rules and account tests need Java 21. Changing a generator on purpose: bump the game's `ver` and run
`npm run golden:update`. `npm run qa:dashboard` builds the report published at
[`/qa`](https://mikaelopes.github.io/puzzle-games/qa/).
