// Spec 5.8: the new game's TIERS and coin constants come from src/data/economy.js.
// Nothing in src/ except src/data/game.js itself may take TIERS, START, PAY, WAIT or CAP from
// src/data/game.js (that file stays Classic's word-for-word copy).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'

const BANNED = ['TIERS', 'START', 'PAY', 'WAIT', 'CAP']
const GAME = resolve('src/data/game.js')

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(m?js|jsx)$/.test(e.name) ? [join(dir, e.name)] : [])
}

// Every `import ... from '...'` and `export ... from '...'`, including ones split over lines.
function importsOf(src) {
  const out = []
  const re = /\b(?:import|export)\s+([^'";]*?)\s*from\s*['"]([^'"]+)['"]/gs
  for (const m of src.matchAll(re)) out.push({ what: m[1], from: m[2] })
  return out
}

function problems(file, src) {
  const bad = []
  for (const { what, from } of importsOf(src)) {
    const to = resolve(dirname(file), from)
    if (!from.startsWith('.') || (to !== GAME && to + '.js' !== GAME)) continue // with or without the extension
    if (/\*/.test(what)) bad.push(`${file}: namespace import of data/game.js`)
    const names = (what.match(/\{([^}]*)\}/)?.[1] ?? '').split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)
    for (const n of names) if (BANNED.includes(n)) bad.push(`${file}: ${n} from data/game.js`)
  }
  return bad
}

test('no file in src/ takes TIERS, START, PAY, WAIT or CAP from src/data/game.js', () => {
  const bad = files('src').filter((f) => resolve(f) !== GAME).flatMap((f) => problems(f, readFileSync(f, 'utf8')))
  assert.deepEqual(bad, [])
})

test('the import check catches the patterns it is meant to', () => {
  const f = 'src/components/X.jsx'
  assert.equal(problems(f, "import { R, TIERS } from '../data/game.js'").length, 1)
  assert.equal(problems(f, "import {\n  R,\n  CAP as Cap,\n} from \"../data/game.js\"").length, 1)
  assert.equal(problems(f, "import * as G from '../data/game.js'").length, 1)
  assert.equal(problems(f, "export { PAY } from '../data/game.js'").length, 1)
  assert.equal(problems(f, "import { TIERS } from '../data/game'").length, 1)
  assert.equal(problems(f, "import { R, T } from '../data/game.js'").length, 0)
  assert.equal(problems(f, "import { TIERS } from '../data/economy.js'").length, 0)
})
