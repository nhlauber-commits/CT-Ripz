// Game sounds, made with the Web Audio API from no files.
// play(name): 'tap', 'coin', 'tear', 'flip', and 'level', and 'sting0' to 'sting4' (one per rarity, Common to Legendary).
// Nothing plays before the first user gesture (the audio context is made then), or while muted.

let ctx = null, out = null, noise = null
let on = true // the sound setting; App keeps it in step with S.settings.sound
let armed = false // set by the first pointer or key press

/** Turns sound on or off (the mute button and the Settings sheet). */
export function setSound(v) { on = !!v }

function arm() {
  if (armed) return
  const AC = typeof window != 'undefined' && (window.AudioContext || window.webkitAudioContext)
  if (!AC) return
  try {
    ctx = new AC()
    out = ctx.createGain()
    out.gain.value = 0.32
    out.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    armed = true
  } catch (e) { ctx = null }
}
if (typeof window != 'undefined') {
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, arm, { capture: true, once: true })
}

// One note: an oscillator with a quick attack and an exponential fade.
function tone(f, at, len, { type = 'square', vol = 0.5, to = null } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out)
  o.start(t); o.stop(t + len + 0.02)
}

// A burst of filtered noise, its band sweeping from f to `to`.
function hiss(at, len, f, to, vol = 0.6, q = 1.2) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noise
  bp.type = 'bandpass'; bp.Q.value = q
  bp.frequency.setValueAtTime(f, t)
  bp.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(bp).connect(g).connect(out)
  s.start(t, Math.random() * Math.max(0, noise.duration - len - 0.05)); s.stop(t + len + 0.02) // the offset never runs past the buffer
}

// Note frequencies for the stings (C major, climbing with rarity).
const N = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093 }

const SOUNDS = {
  tap: () => tone(740, 0, 0.05, { vol: 0.25, to: 520 }),
  coin: () => { tone(988, 0, 0.09, { vol: 0.35 }); tone(1319, 0.075, 0.28, { vol: 0.35 }) },
  tear: () => { hiss(0, 0.32, 900, 5200, 0.8, 0.9); hiss(0.08, 0.22, 2400, 700, 0.5, 2) },
  flip: () => { hiss(0, 0.07, 3000, 1200, 0.5, 1.5); tone(420, 0, 0.08, { type: 'triangle', vol: 0.3, to: 220 }) },
  level: () => { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, i * 0.09, 0.3, { vol: 0.22 })); tone(N.G6, 0.4, 0.5, { type: 'triangle', vol: 0.25 }); tone(988, 0.55, 0.1, { vol: 0.3 }); tone(1319, 0.63, 0.3, { vol: 0.3 }) },
  sting0: () => tone(N.C5, 0, 0.16, { type: 'triangle', vol: 0.35 }),
  sting1: () => { tone(N.C5, 0, 0.12, { type: 'triangle', vol: 0.35 }); tone(N.G5, 0.09, 0.2, { type: 'triangle', vol: 0.35 }) },
  sting2: () => [N.C5, N.E5, N.G5].forEach((f, i) => tone(f, i * 0.08, 0.26, { vol: 0.22 })),
  sting3: () => {
    [N.E5, N.G5, N.C6, N.E6].forEach((f, i) => tone(f, i * 0.075, 0.34, { vol: 0.22 }))
    hiss(0.3, 0.4, 6000, 9000, 0.25, 3)
  },
  sting4: () => {
    [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => tone(f, i * 0.07, 0.5, { vol: 0.2 }))
    ;[N.C6, N.E6, N.G6, N.C7].forEach((f) => tone(f, 0.45, 1.1, { type: 'sawtooth', vol: 0.08 }))
    hiss(0.42, 0.9, 7000, 11000, 0.3, 4)
  },
}

/** Plays one sound by name. Does nothing before the first gesture, while muted, or for an unknown name. */
export function play(name) {
  if (!on || !armed || !ctx || !SOUNDS[name]) return
  try {
    if (ctx.state === 'suspended') ctx.resume()
    SOUNDS[name]()
  } catch (e) {}
}
