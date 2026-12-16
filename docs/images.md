# Images (`public/`)

All images live in `public/`, which Vite serves at the site root. Two folders, one convention:

| Folder | Holds | `pack-rip.html` loads | React loads |
|---|---|---|---|
| `art/` | Card art: Wikimedia Commons photos and Higgsfield paintings by Nick | `public/art/<file>` | `art/<file>` |
| `textures/` | Background and surface textures (React only) | never (it makes textures in code) | `textures/<file>` |

## Card art (`art/`)
- File name: `<themeId>_<cardIndex>.jpg`. It only shows once its `"<themeId>:<cardIndex>"` key
  is also in the `ART` list in `pack-rip.html`. `npm test` fails if the list and the folder disagree.
- `IMG` (a supplied image as a card's whole face) is empty: the Honda Prelude now has a photo like the other Whips cards.
- JPEG, about 50 KB each, 300 KB at most.
- Islam: no people. Elsewhere, no brand logos or identifiable people as the subject.
- Do not change existing card art.

## Card photos (Wikimedia Commons, Dec 2026 direction)
- Nick's direction: card art should look real, not illustrated or AI-made. Animals and Whips are done.
- Only Commons files with a CC0, public-domain, CC BY or CC BY-SA licence. No GFDL-only or
  non-free "fair use" files.
- Every photo gets the same 5:7 crop on its subject at 360×504, JPEG about 50 KB
  (per-card crops in `design/art-sources/<theme>-crops.txt`).
- Record each photo in `design/art-sources/<theme>.json` and run `node tools/credits.mjs`, which
  builds `public/credits.html`. CC BY and BY-SA require the credit.
- Whips: one photo per model, the car itself as the subject; its own badges are fine. The photo
  must show the whole car. Every Whips card is framed whole by `tools/photo-fit.swift` (values in
  `design/art-sources/cars-fit.txt`): the car fills about 90% of the card's width, with a gradient
  in the photo's own colours above and below. A photo that cuts the car off is replaced, not cropped.

## Textures (`textures/`)
- JPEG or WebP (PNG only for transparency), tileable unless stated, about 150 KB each at most,
  about 1 MB total.
- Requested in [`design/TEXTURES.md`](../design/TEXTURES.md), which lists every file and its size.

## Who makes images
Only Nick, in Higgsfield, on his computer. Everyone else (and their agents) adds a request
(textures: `design/TEXTURES.md`; card art: a list of card keys and descriptions) and keeps the
code-made fallback until Nick commits the file. Nick enables Higgsfield by adding
`"enabledMcpjsonServers": ["higgsfield"]` to his own `.claude/settings.local.json` and signing in with `/mcp`.
