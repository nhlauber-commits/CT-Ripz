import { useRef } from 'react'

// Sections inside a tab (Binder, Arcade, Stats), so no page is a mile long. `tabs` is [[id, name, badge?]].
// Each section's panel has id `${base}-${id}`. Arrow keys, Home and End move between them.
export default function SubTabs({ base, label, tabs, value, onChange }) {
  const refs = useRef({})
  const key = (e) => {
    const i = tabs.findIndex(([id]) => id === value), L = tabs.length
    const n = e.key === 'ArrowRight' ? (i + 1) % L : e.key === 'ArrowLeft' ? (i + L - 1) % L : e.key === 'Home' ? 0 : e.key === 'End' ? L - 1 : -1
    if (n < 0) return
    e.preventDefault(); onChange(tabs[n][0]); refs.current[tabs[n][0]]?.focus()
  }
  return (
    <div className="subtabs" role="tablist" aria-label={label} onKeyDown={key}>
      {tabs.map(([id, name, badge]) => (
        <button key={id} type="button" role="tab" id={`${base}-t-${id}`} aria-controls={`${base}-${id}`} aria-selected={value === id} tabIndex={value === id ? 0 : -1}
          ref={(el) => { refs.current[id] = el }} onClick={() => onChange(id)}>
          {name}{badge > 0 && <span className="tabdot num">{badge}<span className="vh"> ready</span></span>}
        </button>
      ))}
    </div>
  )
}
