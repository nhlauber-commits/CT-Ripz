# src/: the React app

Vite + React + Tailwind CSS v4, plain JavaScript and JSX. The "Hyperprint" design lives
here; read [`docs/brief.md`](../docs/brief.md) before any visual work.

## Rules
- Ask before adding any library beyond React, Vite and Tailwind.
- Port first, then redesign (see [`docs/prompts/`](../docs/prompts/README.md), Part 1 then Part 2).
- One component per file in `src/components/`.
- Stats logic is pure functions in `src/state/stats.js`, called from the state module, never from components.
- State lives in one place, `src/state/game.js`, the only module that saves. Key `ctripz-v3`,
  copied once from Classic's `packrip-v2` (never written). Pure load and migrate logic is
  `src/state/save.js`; every read and write is wrapped in try/catch.
- Every tunable number (tiers, coins, unlock levels, later pity, Ink, XP ...) lives in
  `src/data/economy.js`, never in components. It may be tuned within the spec's invariants.
  Never take `TIERS`, `START`, `PAY`, `WAIT` or `CAP` from `src/data/game.js` (a test checks).
- Game rules are pure functions in `src/state/` (`economy.js`, `progress.js`, ...) that take
  `rand = Math.random` so tests can pass a seeded one (`src/state/rand.js`). `packs`, `progress`, `social` and `showdown`
  change the save they are given; `dupes`, `stars` and the Upgrader return a new copy.
- Sound: `play(name)` from `src/audio/sound.js` (Web Audio, no files). Buttons tick through one
  listener in `App`; a button can set `data-snd` to its own sound or `none`.
- Play money only.
- Colours: tokens in `src/styles.css` (`@theme`: `bg-ink`, `text-yellow`, `border-legendary` …).
  Add new colours there, never as raw hex in components.
- Heavy SVG filters are defined once (in `App`) and shared, never per card.

## Where ported code goes
| From `pack-rip.html` | To | How |
|---|---|---|
| `T`, `R` (and Classic's old `TIERS` and coin constants, unused by the app) | `src/data/game.js` | copied unchanged |
| `hash`, `rng`, `M`, `PROP`, `sport`, `car`, `motif`, `art`, `emblem` | `src/art/` | copied unchanged, pure functions; render `art(card)` with `dangerouslySetInnerHTML` |
| `KEY`, `IMG`, `ART`, `S`, `save`, `roll`, `dupeValue`, coin timer | `src/state/` | one hook or context |
| rendering, opening packs | `src/components/` | `TopBar`, `Wallet`, `Settings`, `Home`, `Store`, `PackOffer`, `Inventory` (the Binder tab), `Binder`, `Arcade`, `Stats`, `Card`, `OpeningOverlay` |

The CT Ripz 2 economy is not ported: it lives in `src/data/economy.js` (spec 5.2 and 5.8).

## Images
Load card art as `art/<theme>_<index>.jpg` and textures as `textures/<name>` (Vite serves
`public/` at the root). Until a texture file exists, use a code-made version.
Naming, sizes and who makes them: [`docs/images.md`](../docs/images.md).

## Before calling it done
`npm run build` and `npm test` pass. Look at it in the browser at 375px and desktop width,
and say what you could not check.
