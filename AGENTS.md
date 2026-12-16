# CT Ripz (Codex)

The project rules live in `CLAUDE.md` so every AI follows one source. Read it in full before
any task. It covers the game, the rules that never change, commands, the AI team and git.

Codex-specific notes:
- Your usual job here is **reviewer** (see "The AI team" in `CLAUDE.md`). When reviewing, compare
  the branch with `main`, check it against the rules in `CLAUDE.md` and the folder `CLAUDE.md`
  files, and report findings ranked by severity. Do not edit files during a review.
- Folder rules are in `src/CLAUDE.md`, `design/CLAUDE.md` and `tests/CLAUDE.md`. Read the one for
  the folder you are looking at. For visual work, also read `docs/brief.md`.
- If Nick asks you to write code, work on your own branch, run `npm test` and `npm run build`
  (and `npm run check` if `pack-rip.html` changed), and never push to `main`.
- Do not generate images. Add requests to `design/TEXTURES.md` instead (see `docs/images.md`).
