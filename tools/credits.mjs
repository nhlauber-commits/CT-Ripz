// Builds public/credits.html from design/art-sources/*.json.
// Each JSON file lists the photos used for one theme: card key, card name, Commons file,
// source page, licence, licence URL and author. Run: node tools/credits.mjs
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const dir = path.join(root, 'design/art-sources')
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const themes = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => ({ id: f.replace(/\.json$/, ''), rows: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }))

const name = { animals: 'Animals', drugs: 'Drugs', sports: 'Sports', tech: 'Technology', crypto: 'Crypto & Stocks', cars: 'Whips', vapes: 'Vapes', islam: 'Islam' }
const lic = (r) => (r.licenseUrl ? `<a href="${esc(r.licenseUrl)}">${esc(r.license)}</a>` : esc(r.license))
const sections = themes
  .map(
    (t) => `<section>
<h2>${esc(name[t.id] || t.id)}</h2>
<table>
<thead><tr><th>Card</th><th>Photo</th><th>Author</th><th>Licence</th></tr></thead>
<tbody>
${t.rows
  .map(
    (r) =>
      `<tr><td><a href="${esc(r.source)}">${esc(r.card)}</a></td><td><a href="${esc(r.source)}">${esc(r.file)}</a></td><td>${esc(r.author)}</td><td>${lic(r)}</td></tr>`,
  )
  .join('\n')}
</tbody>
</table>
</section>`,
  )
  .join('\n')

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Photo credits · CT Ripz</title>
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Libre+Franklin:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{--navy-deep:#060c18;--navy:#0b1528;--gold:#d4af37;--gold-hi:#ecd074;--ink:#f4efe4;--edge:#22365a;--muted:color-mix(in srgb,var(--ink) 55%,var(--navy))}
*{box-sizing:border-box}
body{margin:0;background:var(--navy-deep);color:var(--ink);font:15px/1.5 'Libre Franklin',system-ui,sans-serif}
main{max-width:1000px;margin:0 auto;padding:32px 20px 60px}
h1,h2{font-family:'Big Shoulders Display',sans-serif;font-weight:800;text-transform:uppercase;letter-spacing:.03em;color:var(--gold-hi);margin:0}
h1{font-size:44px;line-height:1}
h2{font-size:26px;margin:36px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--gold)}
p{color:var(--muted);max-width:70ch}
a{color:var(--gold-hi);text-underline-offset:2px}
a:focus-visible{outline:2px solid var(--gold-hi);outline-offset:2px}
.back{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;font-weight:600;color:var(--muted);border-bottom:1px solid var(--edge);padding:6px 8px}
td{border-bottom:1px solid var(--edge);padding:6px 8px;vertical-align:top;overflow-wrap:anywhere}
td:first-child{font-weight:600;white-space:nowrap}
@media (max-width:600px){th:nth-child(2),td:nth-child(2){display:none}}
</style>
</head>
<body>
<main>
<a class="back" href="./">← Back to CT Ripz</a>
<h1>Photo credits</h1>
<p>These card photos come from Wikimedia Commons. Each one was cropped, resized and colour-graded for the
cards. Each adapted photo is shared under the same licence as its original, shown below.</p>
${sections}
</main>
</body>
</html>
`
fs.writeFileSync(path.join(root, 'public/credits.html'), html)
console.log('wrote public/credits.html,', themes.reduce((n, t) => n + t.rows.length, 0), 'photos')
