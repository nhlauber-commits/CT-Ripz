import { useEffect, useRef } from 'react'

const MAX = 160 // never more flecks than this at once

// The one particle canvas for the opening: square foil flecks with ink edges, thrown up and falling.
// `api.current({ x, y, n, colors })` throws a burst (x and y are 0 to 1 across the stage; colors are
// CSS custom property names). The loop runs only while flecks are alive. Off under reduced motion.
export default function Particles({ api, off }) {
  const cv = useRef(null)
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d')
    let parts = [], raf = 0, w = 0, h = 0, last = 0
    const fit = () => {
      const d = Math.min(2, window.devicePixelRatio || 1)
      w = c.clientWidth; h = c.clientHeight
      c.width = Math.round(w * d); c.height = Math.round(h * d)
      g.setTransform(d, 0, 0, d, 0, 0)
    }
    fit()
    window.addEventListener('resize', fit)
    const step = (now) => {
      const k = last ? Math.min(3, (now - last) / 16.7) : 1 // frames' worth of time since the last one, so a slow frame never stretches the flecks' life
      last = now
      g.clearRect(0, 0, w, h)
      parts = parts.filter((p) => p.life > 0 && p.y < h + 40)
      for (const p of parts) {
        p.vy += 0.42 * k; p.vx *= 0.985; p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k; p.life -= 0.009 * k
        g.save()
        g.globalAlpha = Math.min(1, p.life * 2)
        g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 2.3)) // the fleck turns over as it falls
        g.fillStyle = p.c; g.strokeStyle = p.ink; g.lineWidth = 2
        g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); g.strokeRect(-p.s / 2, -p.s / 2, p.s, p.s)
        g.restore()
      }
      raf = parts.length ? requestAnimationFrame(step) : 0
      if (!raf) last = 0
    }
    api.current = ({ x = 0.5, y = 0.45, n = 60, colors = ['--yellow', '--pink', '--cyan'], power = 1 } = {}) => {
      if (off) return
      const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink').trim()
      const cols = colors.map((v) => css.getPropertyValue(v).trim())
      for (let i = 0; i < n && parts.length < MAX; i++) {
        const a = Math.random() * Math.PI * 2, v = (4 + Math.random() * 10) * power
        parts.push({ x: x * w, y: y * h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 7 * power, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
          s: 7 + Math.random() * 9, c: cols[i % cols.length], ink, life: 1 })
      }
      if (!raf) raf = requestAnimationFrame(step)
    }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); api.current = null }
  }, [api, off])
  return <canvas className="fx" ref={cv} aria-hidden="true" />
}
