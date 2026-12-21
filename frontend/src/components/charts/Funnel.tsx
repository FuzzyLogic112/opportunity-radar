import { LEAD_STATES, type LeadStatus } from '@/types/models'

export function Funnel({ counts, active, onPick }: { counts: Record<LeadStatus, number>; active: string; onPick: (s: LeadStatus | '') => void }) {
  const max = Math.max(1, ...LEAD_STATES.map((s) => counts[s] ?? 0))
  return (
    <div className="funnel">
      {LEAD_STATES.map((s) => {
        const n = counts[s] ?? 0
        return (
          <button key={s} type="button" className="st" data-s={s} aria-pressed={active === s} onClick={() => onPick(active === s ? '' : s)}>
            <span>{s}</span>
            <span className="track"><i style={{ width: `${Math.max(n ? 4 : 1.5, (n / max) * 100)}%` }} /></span>
            <span className="n num">{n}</span>
          </button>
        )
      })}
    </div>
  )
}
