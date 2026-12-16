# tests/: npm test and the structural check

- `npm test` runs every `*.test.mjs` here with Node's built-in runner (`node --test`).
  No test libraries; use `node:test` and `node:assert/strict`.
- `art-files.test.mjs` checks that the `ART` and `IMG` lists in `pack-rip.html` match the files
  in `public/art/` and that each image is under 300 KB.
- `game-data.test.mjs` checks the 8 × 100 card split, odds, tiers and coin rules, that `art()`
  draws every card, and that `src/data`, `src/art` and `src/state/artFiles.js` match `pack-rip.html`.
- `stats.test.mjs` covers the pure stats functions in `src/state/stats.js`.
- `npm run check` runs `check.sh` (structural check of `pack-rip.html`) through
  `tools/run-check.mjs`, which stands in Node for Apple's `jsc` on Windows and Linux.
  **Never edit `check.sh`.**
- CI (`.github/workflows/ci.yml`) runs check, test and build on every push and pull request.
