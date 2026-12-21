import { Count } from '@/components/ui/Count'
import { useRadar } from '@/hooks/useRadarStore'

export function Kpis({ onSources }: { onSources: () => void }) {
  const s = useRadar()
  const m = s.summary
  if (!m) return <section className="kpis">{Array.from({ length: 6 }, (_, i) => <div key={i} className="kpi glass skel" style={{ height: 96 }} />)}</section>
  const q = s.query
  const items = [
    { k: 'all', label: '本批订单', v: m.total, unit: '单', hint: `最高优先分 ${m.topScore}`, c: 'var(--c1)' },
    { k: 'low', label: '低竞争', v: m.low, unit: '单', hint: `≤10 人投标 · ${m.unknownBids} 单未知`, c: 'var(--good)', on: () => s.setQuery({ low: !q.low }), pressed: !!q.low },
    { k: 'fast', label: '有快款依据', v: m.fast, unit: '单', hint: '可快速回款的凭据', c: 'var(--c4)', on: () => s.setQuery({ fast: !q.fast }), pressed: !!q.fast },
    { k: 'rate', label: '预计时薪中位数', v: m.medianRate, pre: '¥', unit: '/时', hint: '扣 15% 费用与额外成本', c: 'var(--c5)' },
    { k: 'pipe', label: '报价 / 洽谈中', v: m.pipeline, unit: '单', hint: `已成交或回款 ${m.won} 单`, c: 'var(--c2)', on: () => s.setQuery({ status: q.status === '洽谈中' ? '' : '洽谈中' }), pressed: q.status === '洽谈中' },
    { k: 'err', label: '采集提示', v: m.errors.length, unit: '个', hint: m.errors.length ? m.errors.map((e) => e[0]).join('、') : '全部平台读取正常', c: 'var(--bad)', on: onSources, alert: m.errors.length > 0 },
  ]
  return (
    <section className="kpis" aria-label="关键指标">
      {items.map((d, i) => {
        const body = (
          <>
            <div className="k"><i />{d.label}</div>
            <div className="v num"><Count value={d.v} pre={d.pre} /><small>{d.unit}</small></div>
            <div className="h">{d.hint}</div>
          </>
        )
        const cls = 'kpi glass spot rise' + (d.alert ? ' alert' : '')
        const style = { ['--kc' as string]: d.c, animationDelay: `${i * 0.04}s` }
        return d.on
          ? <button key={d.k} type="button" className={cls} style={style} onClick={d.on} aria-pressed={'pressed' in d ? d.pressed : undefined}>{body}</button>
          : <div key={d.k} className={cls} style={style}>{body}</div>
      })}
    </section>
  )
}
