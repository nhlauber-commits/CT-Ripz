# Task prompts

Paste one part at a time into Claude Code (or Gemini CLI) from the repo root.
Run each part in its own session and merge it before starting a part that needs it.

## Round 1: port, visual identity, usability
The visual identity (Part 2) is the main goal; Part 1 sets it up, Part 3 polishes it.
Run them in order.

| Part | File | Branch | Needs first |
|---|---|---|---|
| 1. Port `pack-rip.html` to React, no visible changes | [part-1-react-port.md](part-1-react-port.md) | `port/react` | nothing |
| 2. Visual identity ("The Vault") | [part-2-vault-identity.md](part-2-vault-identity.md) | `design/vault` | Part 1 merged |
| 3. Usability pass | [part-3-usability.md](part-3-usability.md) | `ux/pass-1` | Part 2 merged |

## Round 2: personality, logo, animations, stats, body font

| Part | Who | File | Branch | Needs first |
|---|---|---|---|---|
| 4. Design assets and logo | Nick, with Higgsfield | [part-4-higgsfield-kit.md](part-4-higgsfield-kit.md) | `design/higgsfield-kit` | nothing (can start now) |
| 5. Body font | Claude | [part-5-body-font.md](part-5-body-font.md) | `design/body-font` | Part 1 merged |
| 6. Stats tab | Claude | [part-6-stats-tab.md](part-6-stats-tab.md) | `feature/stats` | Part 1 merged |
| 7. Pack and legendary animations | Claude (code), using Nick's images from Part 4 when they exist | [part-7-pack-animations.md](part-7-pack-animations.md) | `feature/pack-animations` | Part 2 merged |

Parts 5 and 6 touch different files and can run at the same time.

## Round 3: CT Ripz 2 (a full pack-rip game)
The design is [the CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), approved by the
owner on 2026-12-15. Run the parts **in order, one at a time**. Each one builds on the save and state
code of the one before, so running two at once would cause clashes.

| Part | File | Branch | Needs first |
|---|---|---|---|
| 8. Foundation: economy file, new save, five tabs, settings, sound | [part-8-foundation.md](part-8-foundation.md) | `ripz2/foundation` | nothing |
| 9. Pity (Hype meter), Hot Drop, free packs | [part-9-packs-pity.md](part-9-packs-pity.md) | `ripz2/packs-pity` | Part 8 merged |
| 10. Duplicates: Ink, Shred, Craft, Forge | [part-10-duplicates.md](part-10-duplicates.md) | `ripz2/duplicates` | Part 9 merged |
| 11. Opening 2.0: tells, walkout, sound, ×10, summary, reel | [part-11-opening.md](part-11-opening.md) | `ripz2/opening` | Part 10 merged |
| 12. Progression: levels, missions, streak, collections, achievements | [part-12-progression.md](part-12-progression.md) | `ripz2/progression` | Part 11 merged |
| 13. Arcade: Wonder Pick, Upgrader, Rip Battle | [part-13-arcade.md](part-13-arcade.md) | `ripz2/arcade` | Part 12 merged |
| 14. Simulated social: live feed, weekly league | [part-14-social.md](part-14-social.md) | `ripz2/social` | Part 13 merged |
| 15. Balance, polish and review | [part-15-polish.md](part-15-polish.md) | `ripz2/polish` | Part 14 merged |

To start a part, open a new Claude Code session in this repo and say:
`Do docs/prompts/part-N-<name>.md`.

### Rules for every part (8 to 15)
- **Read first:** `CLAUDE.md`, the folder `CLAUDE.md` for every folder you touch, the spec, and
  `docs/brief.md` before any screen work. Where this round's spec and an older doc disagree, the
  spec wins (Part 8 brings the docs in line).
- **Never change** a card's name, theme, category key, category label or rarity, or anything in
  `T` or `R`. Never edit `pack-rip.html` or `check.sh`.
- **Play money only.** No purchases, ads, cash-out or real-money anything.
- **Honest by rule.** Shown odds are the real odds. Animations only show what the game already
  decided. Tells never point higher than the truth. CPU players are always labelled "CPU".
- **Numbers.** Every tunable number lives in `src/data/economy.js`, never in components. Game
  rules are pure functions in `src/state/` that take `rand` so tests can seed them. Only
  `src/state/game.js` saves.
- **Saves.** Saved state uses `ctripz-v3`. New fields are optional and filled in on load, so every
  older save still loads.
- **Screens.** Use the `frontend-design` skill for every screen. Follow the Hyperprint brief: a
  plain, flat or quiet screen is a failed screen. Colours come from tokens. Use only the three
  fonts.
- **Every control** works with keyboard and touch, has a visible focus state, and is at least 44px
  tall on phones. The page works at 375px with no horizontal scroll and respects
  `prefers-reduced-motion`. No `alert`, `confirm` or `prompt`.
- **Art is Nick's.** Do not create, generate, download or change any image: no card art, no
  textures, no Higgsfield, no files in `public/art/` or `public/textures/`. Cards use their
  existing art. Anything new that needs a picture (posters, badges, Arcade panels, the reel)
  uses code-made filler (CSS, inline SVG, the existing `Card` component or `art()`), clearly
  easy to swap later.
- **Libraries.** No new libraries. `gsap` and `motion` are already installed and may be used;
  prefer CSS.
- **Dev-only switches** (forced pulls, clock offsets) never reach the production build.
- **Git.** Work on the branch you are given (normally the part's branch), in small commits with
  plain messages. Never push, open a PR or merge unless the owner says so; the owner is
  currently keeping CT Ripz 2 local.
- **Done when** (every part):
  - `npm run check` ends with `CHECK OK`, and `npm test` and `npm run build` pass locally.
  - The GitHub run is green, once the work is pushed.
  - The work is checked in the browser at 375px and at desktop width, with screenshots in the PR.
  - The Design plugin's critique and accessibility review have run, if installed.
  - Say what you could not verify.
