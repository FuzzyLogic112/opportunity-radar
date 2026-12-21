import { useState } from 'react'
import type { OrderPoint } from '@/types/models'

/** 雷达主视觉：越靠近中心优先分越高；扫描线经过时光点亮起 */
export function Radar({ points, activeId, visible, onPick }: { points: OrderPoint[]; activeId: number | null; visible: Set<number> | null; onPick: (id: number) => void }) {
  const [tip, setTip] = useState('')
  const C = 124, R = 108
  const a = Math.PI / 3
  const x2 = C + R * Math.cos(-a), y2 = C + R * Math.sin(-a)
  const placed = points.map((p, i) => {
    const ang = (i * 137.5 + 20) % 360
    const rad = (1 - Math.min(100, p.score) / 100) * R * 0.95 + 8
    const th = (ang * Math.PI) / 180
    return { p, ang, x: C + rad * Math.cos(th), y: C + rad * Math.sin(th) }
  })
  const act = placed.find((q) => q.p.id === activeId)
  return (
    <div className="radar" aria-label="订单雷达，越靠近中心优先分越高">
      <svg viewBox="0 0 248 248">
        <defs>
          <linearGradient id="sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--accent)" stopOpacity="0" /><stop offset="1" stopColor="var(--accent)" stopOpacity=".55" /></linearGradient>
          <radialGradient id="core"><stop offset="0" stopColor="var(--accent)" stopOpacity=".35" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R * 0.42} fill="url(#core)" />
        {[R * 0.33, R * 0.66, R].map((r, i) => <circle key={i} className={'ring' + (i === 2 ? ' o' : '')} cx={C} cy={C} r={r} />)}
        <path className="cross" d={`M${C - R} ${C}H${C + R}M${C} ${C - R}V${C + R}`} />
        <text x={C + 3} y={C - R * 0.33 + 11}>90</text>
        <text x={C + 3} y={C - R * 0.66 + 11}>70</text>
        <g className="sweep">
          <path d={`M${C} ${C}L${C + R} ${C}A${R} ${R} 0 0 0 ${x2} ${y2}Z`} fill="url(#sw)" transform={`rotate(60 ${C} ${C})`} opacity=".55" />
          <line x1={C} y1={C} x2={C + R} y2={C} stroke="var(--accent)" strokeWidth="1.5" transform={`rotate(60 ${C} ${C})`} />
        </g>
        {placed.map(({ p, ang, x, y }) => {
          const col = p.currency === 'CNY' ? 'var(--c1)' : 'var(--c2)'
          const dim = visible && !visible.has(p.id)
          return (
            <circle key={p.id} className={'blip' + (p.id === activeId ? ' on' : '') + (dim ? ' dim' : '')} cx={x} cy={y} r={3.5 + p.score / 22} fill={col}
              style={{ color: col, animationDelay: `${(ang / 360) * 4 - 4}s` }}
              onClick={() => onPick(p.id)} onMouseEnter={() => setTip(`${p.name} · ${p.score} 分`)} onMouseLeave={() => setTip('')}>
              <title>{`${p.name} · ${p.score} 分`}</title>
            </circle>
          )
        })}
        {act && <circle className="sel" cx={act.x} cy={act.y} r={11} />}
      </svg>
      <div className="tip" style={{ opacity: tip ? 1 : 0 }}>{tip}</div>
    </div>
  )
}
