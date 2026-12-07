# Caderno de Lógica

Free logic puzzles in the browser, with no ads and no purchases. **Live:** https://mikaelopes.github.io/puzzle-games/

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
| Conexões (`conexoes`) | 16 words, 4 hidden groups of 4 |
| Criptograma (`criptograma`) | Brazilian proverbs under a letter substitution |
| Quente ou Frio (`quentefrio`) | Guess a secret word by its semantic "temperature" |
| Palavra Oculta (`oculta`) | Find a 4–7 letter word from per-letter colour feedback |

- **Endless levels:** every puzzle is generated in the browser. Track levels use a fixed seed, so "Médio 7" is always the same puzzle.
- **Guaranteed unique solutions:** Sudoku and Shikaku only accept a puzzle a logical solver can finish without guessing. Detetive checks uniqueness by exhaustive search. Ligar os pontos, Rainhas, Sol e Lua and Nonograma also only accept logically solvable puzzles, and their hints use the same engine.
- **Own data:** Conexões has 56 Portuguese categories (wordplay in the higher tiers); Quente ou Frio uses ~300 words in 8 themes, with subgroups and tags that define the "distance" between words. Palavra Oculta draws from ~3,900 common words (Brazilian Portuguese frequency list, without plurals, names or profanity) and accepts ~63k guesses (`js/oculta-ok.js`, loaded only when the game opens).
- **Lessons and teaching hints:** each game has short lessons; hints say where to look and which technique applies before revealing anything.
- **Progress:** 5 tiers × 12 levels per game, stars (3 without hints), a daily challenge, autosave.

No dependencies and no build step: open `index.html` or serve the folder (`python3 -m http.server`).

## Code layout

- `js/core.js`: seeded RNG, helpers, `Store` (all persistence goes through it) and the game registry.
- `js/<game>.js`: one file per game, registering `{id, name, tagline, accent, thumb, tiers, lessons, generate(tier, rng), play(el, puzzle, ctx)}`.
- `js/app.js`: screens, routing, timer, hints panel, win dialog.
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

### Tests

```
node tests/unit.mjs                      # progress merge and generation for every game
python3 -m http.server 8765 &            # local server
node tests/account.e2e.cjs               # sign-in and sync against a fake Firebase (Playwright)
```
