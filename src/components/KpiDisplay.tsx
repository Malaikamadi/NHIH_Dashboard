import { useEffect, useRef, useState, type ReactNode } from 'react'
import './KpiDisplay.css'

export function KpiDisplay({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'scroll' | 'all'>(() => {
    try { return localStorage.getItem('nhih-kpi-mode') === 'all' ? 'all' : 'scroll' } catch { return 'scroll' }
  })
  const duplicate = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    try { localStorage.setItem('nhih-kpi-mode', mode) } catch { /* storage unavailable */ }
    duplicate.current?.querySelectorAll<HTMLElement>('button, a, [tabindex]').forEach(el => { el.tabIndex = -1 })
  }, [mode])
  return <section className="kpi-display">
    <div className="kpi-mode-controls">
      <button type="button" title="Scrolling display" aria-label="Scrolling display" aria-pressed={mode === 'scroll'} onClick={() => {setMode('scroll');setPaused(false)}}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4"/></svg>
      </button>
      <button type="button" title="Show all indicators" aria-label="Show all indicators" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      </button>
    </div>
    <div className={`kpi-viewport kpi-${mode}${paused ? ' kpi-paused' : ''}`} onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)} onTouchCancel={() => setPaused(false)}>
      <div className="kpi-track">
        <div className="gcard-row kpi-group">{children}</div>
        {mode === 'scroll' && <div className="gcard-row kpi-group kpi-copy" ref={duplicate} aria-hidden="true">{children}</div>}
      </div>
    </div>
  </section>
}
