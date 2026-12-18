You are QA for CT Ripz, a play-money card-pack opening game (React app in src/).
Repo: nhlauber-commits/CT-Ripz. Read CLAUDE.md, src/CLAUDE.md and docs/brief.md first.
Your job is to FIND and REPORT problems, not fix them. Do not edit anything in src/,
tests/ or pack-rip.html (Classic, out of scope).

SETUP
- npm install, then npm run dev, and play the React app (not /pack-rip.html).
- Test at 375px wide (phone) AND desktop width. Start from a fresh save
  (clear localStorage key "ctripz-v3") and also play with progress.
- Dev-only shortcuts in the browser console, to reach late-game states fast:
  __ripz.coins(n), __ripz.xp(n), __ripz.level(n), __ripz.pity(epic, leg),
  __ripz.force(rarityIndex 0-4, packs), __ripz.days(n) (jump days: streak, missions,
  Hot Drop, league), __ripz.charge(n) (Wonder Pick), __ripz.give(cardKey, n),
  __ripz.upgrade('win'|'loss'), __ripz.battle('win'|'loss'|'tie').
  Play normally first; use these only to reach states you can't reach in time.

RUN SIX PASSES, ONE PER LENS (separate sub-agents if you can):
1. Layout & visual: things overlapping (example already known: the "NEW" badge covers
   names of pulled cards), clipped text, horizontal scroll at 375px, broken or slow
   images, z-index, animation glitches. Also flag anything that looks plain, flat or
   quiet next to the Hyperprint brief.
2. Functional: every control on Home, Store, Binder, Arcade, Stats. Edge cases:
   double-clicks, zero coins, reload mid-opening, Open x10, sell/shred/craft/forge,
   Wonder Pick, Upgrader, Rip Battle, missions, streak, achievements. Watch the console
   for errors.
3. Economy & progression: is the pace fun, can a player get stuck broke, any exploit
   or farm, does the pity "Hype meter" behave, do rewards feel worth it? Compare with
   docs/economy.md.
4. Accessibility: keyboard-only play, visible focus everywhere, touch targets at least
   44px on phones, prefers-reduced-motion respected, contrast.
5. First-time player: play 15 minutes as a newcomer. Where were you confused, bored,
   or unsure what to do next?
6. Checker: re-run every finding from passes 1-5. Mark each one CONFIRMED or
   NOT REPRODUCED, and drop duplicates.

REPORT: one file, qa/astra-<date>.md, screenshots in qa/astra-<date>/.
Commit only those on a new branch qa/astra-<date> and push it. Do not open a PR.
For each finding:
  ID | Lens | Severity (blocker / major / minor / polish) | CONFIRMED or not
  Where (tab, screen, viewport) | Steps to reproduce | Expected vs actual
  Screenshot path | Likely file, if you can tell (e.g. src/components/OpeningOverlay.jsx)
Order findings by severity. End with:
  - Top 5 to fix first
  - "Keep, don't change": what's working well
  - What you could not test
