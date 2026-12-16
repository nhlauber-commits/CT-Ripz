import { useEffect, useState } from 'react'
// Re-renders the caller every `ms` (for the simulated feed and league, which move with the clock). Returns the count.
export function useBeat(ms) {
  const [n, setN] = useState(0)
  useEffect(() => { const id = setInterval(() => setN((k) => k + 1), ms); return () => clearInterval(id) }, [ms])
  return n
}
