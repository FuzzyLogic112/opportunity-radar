import { useEffect, useState } from 'react'
import { Count } from '@/components/ui/Count'
import { Icon } from '@/components/ui/Icon'
import { bidsHint, hasFast, isLatin, market, scoreColor } from '@/domain/format'
import { SCORE_PARTS_META, type Order } from '@/types/models'

const PART_COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)']

export function ScoreRing({ x }: { x: Order }) {
  const [go, setGo] = useState(false)
  useEffect(() => { setGo(false); const t = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))); return () => cancelAnimationFrame(t) }, [x.id])
  const r = 40, C = 2 * Math.PI * r, gap = 3.2
  let off = 0
  return (
    <div className="ring" role="img" aria-label={`综合优先分 ${x.score}`}>
      <svg viewBox="0 0 96 96">
        {SCORE_PARTS_META.map((m, i) => {
          const seg = (C * m.max) / 100, len = Math.max(0, seg - gap), v = (x.parts[i] ?? 0) / m.max
          const o = off
          off += seg
          return (
            <g key={m.key}>
              <circle cx="48" cy="48" r={r} stroke="var(--line-2)" strokeDasharray={`${len} ${C}`} strokeDashoffset={-o} strokeLinecap="butt" />
              <circle cx="48" cy="48" r={r} stroke={PART_COLORS[i]} strokeDasharray={`${go ? len * v : 0} ${C}`} strokeDashoffset={-o} strokeLinecap="butt"
                style={{ transition: `stroke-dasharray .9s cubic-bezier(.32,.72,0,1) ${i * 70}ms`, filter: `drop-shadow(0 0 3px ${PART_COLORS[i]})` }} />
            </g>
          )
        })}
      </svg>
      <div className="c"><div><b className="num" style={{ color: scoreColor(x.score) }}><Count value={x.score} dur={800} /></b><small>优先分</small></div></div>
    </div>
  )
}

export function Overview({ x }: { x: Order }) {
  const [go, setGo] = useState(false)
  useEffect(() => { setGo(false); const t = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))); return () => cancelAnimationFrame(t) }, [x.id])
  return (
    <>
      <div className="stats">
        <div className="stat"><div className="k">报价 · 项目原币</div><div className="v big num">{x.quote}</div><div className="h">{x.hours} 小时{x.days ? ` · 约 ${x.days} 天交付` : ''}</div></div>
        <div className="stat"><div className="k">买家预算 · 项目原币</div><div className="v num">{x.budget || '未注明'}</div><div className="h">以平台页面为准</div></div>
        <div className="stat"><div className="k">预计时薪 · 人民币估算</div><div className="v num"><Count value={x.rate} pre="¥" suf=" /时" dur={700} /></div><div className="h">折算系数 {x.fx} · 额外成本 ¥{x.cost}</div></div>
        <div className="stat"><div className="k">投标竞争</div>
          <div className="v num" style={{ color: x.bids == null ? 'var(--faint)' : x.low ? 'var(--good)' : x.bids > 30 ? 'var(--bad)' : undefined }}>{x.bids == null ? '未知' : `${x.bids} 人`}</div>
          <div className="h">{bidsHint(x)}</div></div>
      </div>
      <div className="notes">
        <div className="note warn"><Icon name="warn" size={16} /><div><div className="t">交付风险</div><p>{x.risk || '未标注风险，仍需确认交付格式与验收标准。'}</p></div></div>
        <div className="note info"><Icon name="card" size={16} /><div><div className="t">平台回款规则</div><p>{x.pay}</p>{x.rule && <a href={x.rule} target="_blank" rel="noopener noreferrer">平台回款说明 ↗</a>}</div></div>
        <div className={'note' + (hasFast(x) ? ' good' : '')}><Icon name="bolt" size={16} /><div><div className="t">快款依据</div><p>{x.proof ? x.proof + (x.quick ? '' : '（未标记为快款）') : '没有明确快款凭据，报价前先确认担保与验收条件。'}</p></div></div>
      </div>
      <div className="sec">
        <div className="sec-h"><h3>评分构成</h3><span className="aside">原始分项上限 35/25/20/10/10 · 总分按发布时的权重</span></div>
        <div className="breakdown">
          {SCORE_PARTS_META.map((m, i) => (
            <div key={m.key} className="bd" style={{ ['--pc' as string]: PART_COLORS[i] }}>
              <span className="l">{m.label}</span>
              <span className="tr"><i style={{ width: go ? `${((x.parts[i] ?? 0) / m.max) * 100}%` : 0, transitionDelay: `${i * 60}ms` }} /></span>
              <span className="v num"><b>{x.parts[i]}</b>/{m.max}</span>
            </div>
          ))}
        </div>
        <details className="calc">
          <summary>估算依据与方法</summary>
          <div>
            <div className="formula">({x.price} × {x.fx} × 0.85 − {x.cost}) ÷ {x.hours} h ≈ ¥{x.rate}/时</div>
            <dl className="kv">
              {[['项目原价', `${x.price} ${x.currency}`], ['市场', market(x)], ['折算系数', x.fx], ['额外成本', `¥${x.cost}`], ['范围清晰度', `${x.clarity} / 15`], ['已注资', x.funded ? '是' : '否'], ['快款标记', x.quick ? '是' : '否']].map(([k, v]) => (
                <div key={String(k)} style={{ display: 'contents' }}><dt>{k}</dt><dd>{String(v)}</dd></div>
              ))}
            </dl>
            <p>竞争 35 分（无投标数据按 10 分计）、成交条件 25 分、回款 20 分、交付速度 10 分、预计时薪 10 分。时薪预留 15% 平台费用后扣除额外成本。分数用于排序，不代表成交概率。</p>
          </div>
        </details>
      </div>
      <div className="sec">
        <div className="sec-h"><h3>平台原文摘要</h3></div>
        <p className="brief" lang={isLatin(x.brief) ? 'en' : 'zh'}>{x.brief}</p>
      </div>
    </>
  )
}
