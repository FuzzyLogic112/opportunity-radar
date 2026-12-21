import { memo, type CSSProperties } from 'react'
import { bidsHint, bidsLabel, fmt, hasFast, market, scoreColor } from '@/domain/format'
import type { Order } from '@/types/models'

function MiniRing({ score }: { score: number }) {
  const r = 15.5, C = 2 * Math.PI * r
  return (
    <span className="mini">
      <svg viewBox="0 0 38 38"><circle cx="19" cy="19" r={r} stroke="var(--line-2)" /><circle cx="19" cy="19" r={r} stroke={scoreColor(score)} strokeDasharray={`${(C * score) / 100} ${C}`} style={{ transition: 'stroke-dasharray .8s cubic-bezier(.32,.72,0,1)' }} /></svg>
      <b className="num" style={{ color: scoreColor(score) }}>{score}</b>
    </span>
  )
}

export const OrderRow = memo(function OrderRow({ x, active, checked, flash, onOpen, onCheck, rowRef, style }: {
  x: Order; active: boolean; checked: boolean; flash: boolean
  onOpen: (id: number) => void; onCheck: (id: number) => void; rowRef: (el: HTMLDivElement | null) => void; style?: CSSProperties
}) {
  return (
    <div ref={rowRef} className={'trow' + (flash ? ' flash' : '')} role="option" aria-selected={active} tabIndex={active ? 0 : -1} data-id={x.id} style={style}
      onClick={() => onOpen(x.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(x.id) } }}>
      <div className="c-check" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" className="cb" checked={checked} onChange={() => onCheck(x.id)} aria-label={`选择 ${x.name}`} />
      </div>
      <div className="c-score score"><MiniRing score={x.score} /></div>
      <div className="c-ttl ttl">
        <div className="n" title={x.name}>{x.name}</div>
        <div className="s">
          <span>{x.site}</span><span>·</span><span>{market(x)}</span>
          <span className="o" title={x.title}>· {x.title && x.title !== x.name ? x.title : x.when}</span>
          {hasFast(x) && <span className="tag fast">快款</span>}
          {!x.open && <span className="tag">待确认可投</span>}
          {x.remindAt && <span className="tag" title={new Date(x.remindAt).toLocaleString('zh-CN')}>⏰ 提醒</span>}
        </div>
      </div>
      <div className={'c-bids bids r ' + (x.bids == null ? 'unk' : x.low ? 'low' : x.bids > 30 ? 'hot' : '')}><b className="num">{bidsLabel(x)}</b><span>{bidsHint(x)}</span></div>
      <div className="c-rate rate r num"><b>¥{fmt(x.rate)}</b><span>/ 小时</span></div>
      <div className="c-quote quote r num"><b>{x.quote}</b><span>{x.hours} h{x.days ? ` · ${x.days} 天` : ''}</span></div>
      <div className="c-pay paycell" title={x.pay}>{x.pay}</div>
      <div className="c-st"><span className="badge st" data-s={x.status}><i />{x.status}</span></div>
    </div>
  )
})
