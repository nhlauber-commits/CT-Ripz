import { TIERS } from '../data/game.js'
import { esc } from '../art/helpers.js'
import { emblem } from '../art/art.js'

// A sealed pack wrapper in the theme's colours. tag is 'div' or 'button'.
export default function Pack({ t, ti, tag: Tag = 'div', ...rest }) {
  // the tier seal (I / III / V) is struck into the wrapper's corner like a mint mark
  const seal = ['I', 'III', 'V'][ti]
  const html = `<span class="shine"></span><span class="mint" aria-hidden="true">${seal}</span>${emblem(t)}<span class="nm">${esc(t.name)}</span><span class="tag">${TIERS[ti].name} ×${TIERS[ti].n}</span>`
  return (
    <Tag
      className={'pack t' + (ti + 1)}
      style={{ '--a': t.a, '--b': t.b }}
      dangerouslySetInnerHTML={{ __html: html }}
      {...rest}
    />
  )
}
