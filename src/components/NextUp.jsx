import { useRef, useState } from 'react'
import { TIERS, STREAK, SHOW } from '../data/economy.js'
import {
  useGame, ready, streak, claimStreakDay, claimEverything, dismissNotice, freeCount, untilFree, wonderCharges, arcadeOpen, showPaid, starReady, unlocked,
} from '../state/game.js'
import { rewardText } from '../state/progress.js'
import { ownedCount } from '../state/showdown.js'
import { play } from '../audio/sound.js'
import { useBeat } from './useBeat.js'
import Burst from './Burst.jsx'

const fmt = (n) => n.toLocaleString('en-US')
const s = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`
const inTime = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m` }

// Home's first sticker: the single best thing to do now, as one button, and up to three more as short links.
// The order runs from "free and waiting" to "worth a visit", so the page never opens on homework.
export default function NextUp({ theme, go, onClaim, onStash }) {
  const S = useGame(); useBeat(30000)
  const [say, setSay] = useState('')
  const at = useRef(0) // the button's job changes after a press, so a double click never does two things
  const r = ready(), n = r.binder + r.stats + r.missions, day = streak(), free = freeCount(), arcade = arcadeOpen()
  const stash = S.freePacks[0], stashTier = stash && TIERS.find((t) => t.id === stash.tier)
  const best = [...TIERS].reverse().find((t) => unlocked(t.lvl) && S.coins >= t.cost)

  const claimAll = () => {
    const c = claimEverything()
    if (!c.ok) return
    const got = [c.coins && `${fmt(c.coins)} coins`, c.ink && `${fmt(c.ink)} Ink`, c.packs.length && s(c.packs.length, 'reward pack')].filter(Boolean)
    setSay(`Claimed ${s(c.count, 'reward')}: ${got.join(', ')}.`); play('coin')
  }
  const list = []
  const add = (id, title, text, btn, f, snd) => list.push({ id, title, text, btn, f, snd })
  if (!S.opened && free) add('first', 'Rip your first pack', `It is free: 3 ${theme.name} cards. Change the theme below if you like.`, 'Open it', onClaim)
  if (!day.today && S.opened) add('streak', `Day ${day.next} is ready`, `Your daily reward: ${rewardText(STREAK[day.next - 1])}.`, 'Claim it', () => { const x = claimStreakDay(); if (x.ok) setSay(`Day ${x.day} claimed: ${rewardText(x.reward)}.`) }, 'coin')
  if (n) add('claim', s(n, 'reward') + ' ready', [r.missions && s(r.missions, 'mission'), r.binder && `${r.binder} in the Binder`, r.stats && s(r.stats, 'achievement')].filter(Boolean).join(', ') + '.', 'Claim all', claimAll, 'none')
  if (stashTier) add('stash', `A free ${stashTier.name} is waiting`, `${s(S.freePacks.length, 'reward pack')} to open. It opens in ${theme.name}.`, `Open the ${stashTier.name}`, () => onStash(0, stash.tier))
  if (S.opened && free) add('free', 'Free Triple ready', `Opens in ${theme.name}. One more builds up while you play.`, 'Open it', onClaim)
  if (S.show.run && !S.show.run.over) add('run', `Showdown: round ${S.show.run.r}`, 'Your run is saved where you left it.', 'Play on', () => go('arcade', 'show'))
  if (arcade && wonderCharges()) add('wonder', 'Wonder Pick is charged', 'Choose one of three CPU packs and keep a card.', 'Take a pick', () => go('arcade', 'wonder'))
  if (arcade && !(S.show.run && !S.show.run.over) && showPaid() < SHOW.ladder.length && ownedCount(S) >= SHOW.need) add('show', 'Play a Showdown', `Clear round ${SHOW.ladder[showPaid()].r} today for ${rewardText(SHOW.ladder[showPaid()].reward)}.`, 'Play', () => go('arcade', 'show'))
  const stars = starReady(S).length
  if (stars) add('stars', `${s(stars, 'card')} can take a star`, 'Spare copies and Ink make them worth more.', 'Go to the Binder', () => go('inventory', 'cards'))
  if (best) add('store', 'You can afford a ' + best.name, `${fmt(S.coins)} coins to spend.`, 'Go to the store', () => go('store'))
  if (!list.length) { const w = untilFree(); add('rest', 'All caught up', w == null ? 'Coins build up while you are away.' : `Next free Triple in ${inTime(w)}. Coins build up while you are away.`, 'Look through the Binder', () => go('inventory', 'cards')) }
  const [top, ...more] = list
  const act = (x) => () => { if (Date.now() - at.current < 450) return; at.current = Date.now(); setSay(''); x.f() }

  return (
    <div className="sticker nextup">
      <div className="nu-rays" aria-hidden="true" />
      <div className="ht" aria-hidden="true" />
      <div className="nu-sun" aria-hidden="true"><Burst /></div>
      <div className="nu-main">
        <span className="nu-k">Next up</span>
        <h2 className="misreg">{top.title}</h2>
        <p>{top.text}</p>
        <button type="button" className="btn" data-snd={top.snd} onClick={act(top)}>{top.btn}</button>
      </div>
      {more.length > 0 && (
        <ul className="nu-more" aria-label="Also waiting">
          {more.slice(0, 3).map((x) => <li key={x.id}><button type="button" data-snd={x.snd || 'tap'} onClick={act(x)}><b>{x.title}</b><span>{x.btn}</span></button></li>)}
        </ul>
      )}
      {S.notice > 0 && <p className="nu-note">{s(S.notice, 'finished mission')} {S.notice === 1 ? 'was' : 'were'} paid for you at the reset. <button type="button" onClick={dismissNotice}>Got it</button></p>}
      <p className="nu-say" role="status">{say}</p>
    </div>
  )
}
