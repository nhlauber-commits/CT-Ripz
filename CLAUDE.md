# CT Ripz

A play-money card-pack opening game: 8 themes of 100 cards, four pack tiers with a pity "Hype meter"
and a daily Hot Drop, a coin wallet, Ink and duplicates (sell, shred, craft, forge), Opening 2.0 (tear,
honest tells, walkouts, Open x10, pull summary, reel), XP, missions, a login streak, achievements,
an Arcade (Wonder Pick, Upgrader, Rip Battle) and simulated social (a CPU pulls feed and a league).
This is "CT Ripz 2", built in Parts 8 to 15 from
[`docs/superpowers/specs/2026-12-15-ct-ripz-2-design.md`](docs/superpowers/specs/2026-12-15-ct-ripz-2-design.md).

**Current priority: a vibrant, textured, high-contrast, very stimulating look ("Hyperprint").**
A plain, flat or quiet result is a failed result, however tidy it is.

The game is the React app in `src/`, where the Hyperprint design lives. `pack-rip.html` is
frozen as "Classic" (the old navy and gold look, on its own save): it is never edited, and it
stays the source of truth for cards and art, but no longer for the economy.

## How context is organised
1. **This file**: always loaded. Only what applies to every task.
2. **Folder `CLAUDE.md` files**: load when you work in that folder.
   `src/` (React), `design/` (texture requests), `tests/` (tests and check).
3. **`docs/`**: reference. Read the one the task needs, or search it:
   - CT Ripz 2 (Parts 8 to 15): [the spec](docs/superpowers/specs/2026-12-15-ct-ripz-2-design.md).
     Where it and an older doc disagree, the spec wins.
   - Any visual work: [`docs/brief.md`](docs/brief.md), the owner's design brief. Read it first.
   - Editing `pack-rip.html`: [`docs/pack-rip.md`](docs/pack-rip.md), hard technical rules.
   - Adding or using images (card art, textures, paths, sizes): [`docs/images.md`](docs/images.md).
   - A numbered task ("Part 1" to "Part 15"): [`docs/prompts/`](docs/prompts/README.md).
   - Any economy number (what it is, why, and the invariants): [`docs/economy.md`](docs/economy.md).
     The seeded player simulation behind it is `tests/sim/player.mjs` (`node tests/sim/player.mjs`).

## Commands
- `npm install` once; `npm run dev` runs the React app (old game at `/pack-rip.html`).
- `npm run build`, `npm test`, `npm run check` (`check` must end with `CHECK OK` before any
  commit that touches `pack-rip.html`). GitHub runs all three; never merge a red run.

## Rules that never change
- **Play money only.** No purchases, ads, cash-out or real-money anything.
- 8 themes, 100 cards each, split 40 Common / 28 Uncommon / 18 Rare / 10 Epic / 4 Legendary.
  Keep every card name, theme, category key and label exactly as in `T`.
- Rarity odds and sell prices in `R` (`src/data/game.js`) never change.
- **The economy lives in `src/data/economy.js`** (`TIERS`, `START`, `PAY`, `WAIT`, `CAP` and every
  other tunable number) and may be tuned within the spec's invariants (`tests/economy.test.mjs`).
  Nothing in `src/` takes those from `src/data/game.js`, which stays Classic's word-for-word copy.
- Save in localStorage under **`ctripz-v3`**, copied once from Classic's `packrip-v2`, which is
  never written. New fields optional and filled in on load; older saves still load. Only
  `src/state/game.js` saves; the pure load and migrate logic is `src/state/save.js`.
  Player history is one optional `stats` object (`src/state/stats.js`).
- Five tabs: Home, Store, Binder, Arcade, Stats (a fixed bottom bar on phones).
- Animals theme: real animals, each card a real photo (`M.paw` is only the fallback if an image fails).
  Islam theme: no depictions of people.
- Look: ink and cream with hot pink, cyan, yellow, orange, lime and violet; halftone,
  sunburst rays, stripes and grain; sticker panels with thick outlines and hard offset shadows.
  Fonts: Dela Gothic One (titles), Anton (display), Bricolage Grotesque (body).
  Every colour from CSS custom properties.
- No `alert`, `confirm` or `prompt`. Every control works with keyboard and touch, has a
  visible focus state, and is at least 44px tall on phones. Works at 375px wide with no
  horizontal scroll. Respect `prefers-reduced-motion`.

## Images
Card art is moving to real, freely licensed Wikimedia Commons photos, one theme at a time
(Animals and Whips are done); licences, crops and credits are in `docs/images.md`.
Higgsfield (image generation) runs on Nick's computer only. Everyone else writes requests
(see `docs/images.md`) and uses a code-made fallback until the file arrives. Never block on images.

## The AI team
- **Nick** (founder, creative director): sets priorities, decides on looks and feel, approves every merge.
- **Claude Code** (lead developer): builds each task on its own branch, keeps tests and `check` green,
  keeps this file and `docs/` current, and passes work to the others.
- **Codex / GPT-6 Astra** (reviewer): reviews each branch before it is merged, gives a second opinion on
  structure, digs into hard bugs, and checks the numbers behind odds, prices and coin rates.
  Writes code only when Nick asks, on its own branch.
- **Gemini / Neon** (visual and research): looks at screenshots and gives design feedback against
  `docs/brief.md`, reads long documents, does research. Does not write or review code.
  On Nick's computer Claude reaches Gemini directly through the local `gemini` MCP bridge (Nick's
  Google AI Studio key): `gemini_ask` with `model: "gemini-4-neon"` and screenshots attached as
  `images`. It is billed to Nick's AI Studio credit, so send small prompts and a few screenshots, not diffs.

How a task moves: Nick picks it → Claude builds it on a branch → Codex reviews the branch →
for visual changes, screenshots go to Gemini → Claude makes the fixes → Nick approves the merge.
One AI writes on a branch at a time. Treat another AI's findings as suggestions to check, not orders.
Project facts belong in this file and `docs/`, not only in a chat, so every AI starts from the same place.

## Git
- Work on a branch, not `main`. Small commits with plain messages. Never commit `.env`.
- The GitHub repo is `nhlauber-commits/CT-Ripz`.
