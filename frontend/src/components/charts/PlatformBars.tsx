import type { OrderPoint, SourceStatus } from '@/types/models'

export function PlatformBars({ sources, points, active, onPick }: { sources: SourceStatus[]; points: OrderPoint[]; active: string; onPick: (s: string) => void }) {
  const cnt = (n: string) => points.filter((p) => p.site === n).length
  const names = [...new Set([...sources.map((s) => s.site), ...points.map((p) => p.site)])].sort((a, b) => cnt(b) - cnt(a))
  const src = Object.fromEntries(sources.map((s) => [s.site, s]))
  const max = Math.max(1, ...names.map((n) => src[n]?.candidates || cnt(n)))
  return (
    <div className="plat">
      {names.map((n) => {
        const c = cnt(n), s = src[n], cand = s?.candidates ?? c
        return (
          <button key={n} type="button" disabled={!c} aria-pressed={active === n} title={s && !s.ok ? `${n}：${s.status}` : `${n}：入选 ${c} / 候选 ${cand}`} onClick={() => onPick(active === n ? '' : n)}>
            <span className="nm">{n}{s && !s.ok && <span className="err">● {s.status}</span>}</span>
            <span className="bar"><b style={{ width: `${(cand / max) * 100}%` }} /><i style={{ width: `${Math.max(c ? 4 : 0, (c / max) * 100)}%` }} /></span>
            <span className="n num">{c}/{cand}</span>
          </button>
        )
      })}
    </div>
  )
}
