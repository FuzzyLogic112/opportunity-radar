import { useEffect, useRef, useState } from 'react'
import { bidsLabel } from '@/domain/format'
import { prefersReducedMotion } from '@/hooks/useCountUp'
import type { OrderPoint } from '@/types/models'

/** 竞争 × 预计时薪：x 轴为投标人数（对数），未知单独一列；点大小 = 优先分 */
export function Scatter({ points, activeId, visible, onPick }: { points: OrderPoint[]; activeId: number | null; visible: Set<number> | null; onPick: (id: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(480)
  const [ready, setReady] = useState(prefersReducedMotion)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.max(el.clientWidth, 260)))
    ro.observe(el)
    const t = setTimeout(() => setReady(true), 60)
    return () => { ro.disconnect(); clearTimeout(t) }
  }, [])
  if (!points.length) return <div ref={box} className="empty" style={{ padding: '40px 0' }}>暂无数据</div>
  const H = 186, L = 46, R = 10, T = 10, B = 24
  const known = points.filter((p) => p.bids != null)
  const hasUnk = points.length > known.length
  const maxB = Math.max(10, ...known.map((p) => p.bids as number))
  const unkW = hasUnk ? 44 : 0, pw = W - L - R - unkW
  const xs = (b: number) => L + 12 + (Math.log1p(b) / Math.log1p(maxB)) * (pw - 12)
  const maxR = Math.max(...points.map((p) => p.rate)) * 1.15 || 1
  const ys = (v: number) => T + (1 - v / maxR) * (H - T - B)
  const step = Math.max(50, Math.ceil(maxR / 4 / 50) * 50)
  const grid: number[] = []
  for (let v = 0; v <= maxR; v += step) grid.push(v)
  const sorted = [...points].sort((a, b) => Number(a.id === activeId) - Number(b.id === activeId))
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="各订单投标人数与预计时薪分布">
        <defs><linearGradient id="zoneGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--good)" stopOpacity=".16" /><stop offset="1" stopColor="var(--good)" stopOpacity=".02" /></linearGradient></defs>
        <rect className="zone" x={L} y={T} width={xs(10) + 6 - L} height={H - T - B} rx={8} />
        <text x={L + 7} y={T + 13} style={{ fill: 'var(--good)', opacity: 0.8 }}>低竞争区 ≤10 人</text>
        {grid.map((v) => <g key={v}><line className="grid" x1={L} x2={W - R} y1={ys(v)} y2={ys(v)} /><text x={L - 8} y={ys(v) + 3} textAnchor="end">¥{v}</text></g>)}
        {[0, 5, 10, 20, 50, 100, 200].filter((b) => b <= maxB).map((b) => <text key={b} x={xs(b)} y={H - 7} textAnchor="middle">{b}</text>)}
        {hasUnk && <><line className="grid" x1={W - R - unkW + 4} x2={W - R - unkW + 4} y1={T} y2={H - B} /><text x={W - R - unkW / 2} y={H - 7} textAnchor="middle">未知</text></>}
        <line className="axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        {sorted.map((p, i) => {
          const x = p.bids == null ? W - R - unkW / 2 + ((p.id * 13) % 15) - 7 : xs(p.bids)
          return (
            <circle key={p.id} className={'dot' + (visible && !visible.has(p.id) ? ' dim' : '') + (p.id === activeId ? ' on' : '')}
              cx={x} cy={ready ? ys(p.rate) : H - B} r={ready ? 4 + p.score / 13 : 0}
              fill={p.currency === 'CNY' ? 'var(--c1)' : 'var(--c2)'} fillOpacity={0.9}
              style={{ transitionDelay: ready ? `${Math.min(i, 20) * 30}ms` : undefined }}
              onClick={() => onPick(p.id)}>
              <title>{`${p.name}\n投标 ${bidsLabel(p)} · ¥${p.rate}/时 · 优先分 ${p.score}`}</title>
            </circle>
          )
        })}
      </svg>
    </div>
  )
}
