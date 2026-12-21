/** 6 · 经营总览：实收与估算分开展示；点击进入带对应筛选的列表 */
import { navigate } from '@/app/router'
import { DemoNote, Empty, Loaded, Money, PageHead, Stat, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { business, businessMode, STATUSES, useBiz, useBizChanged } from '@/lib/biz'
import { useSources } from '@/lib/refs'

export default function DashboardView() {
  const [d, reload] = useBiz((signal) => business.dashboard.get(signal), [])
  useBizChanged(['orders', 'payments', 'runs'], reload)
  const { dict: src } = useSources()
  if (businessMode === 'unavailable') return <div className="page-in"><PageHead eyebrow="Overview" title="经营总览" sub="利润、待收、转化与来源。" /><Unavailable what="经营总览" /></div>
  return (
    <div className="page-in">
      <PageHead eyebrow="Overview" title="经营总览" sub="实收数据来自收支台账；在谈估值按最近审核报价折算，只作估算，不计入实收。"
        actions={<button className="btn sm" type="button" onClick={reload}><Icon name="refresh" />刷新</button>} />
      <DemoNote />
      <Loaded load={d} onRetry={reload} what="经营总览" rows={4}>
        {(x) => {
          const stages: [string, number][] = STATUSES.map((s): [string, number] => [s, x.stages[s] ?? 0]).concat(Object.entries(x.stages).filter(([k]) => !(STATUSES as string[]).includes(k)) as [string, number][])
          const maxStage = Math.max(1, ...stages.map(([, n]) => n))
          const bySource = Object.entries(x.by_source).sort((a, b) => b[1] - a[1])
          const byMonth = Object.entries(x.by_month).sort((a, b) => a[0].localeCompare(b[0]))
          const srcId = (name: string) => src?.items.find((s) => s.name === name)?.id
          return (
            <>
              <div className="sec-label">实收（来自收支台账）</div>
              <section className="kpis biz-kpis">
                <Stat label="累计净利润" value={<Money v={x.profit} />} hint="净收入 − 支出" tone="var(--good)" onClick={() => navigate('payments')} />
                <Stat label="净收入" value={<Money v={x.income} />} hint="收入已扣退款" tone="var(--c3)" onClick={() => navigate('payments', { kind: 'income' })} />
                <Stat label="支出" value={<Money v={x.expenses} />} hint="手续费 + AI 成本 + 其他成本" tone="var(--bad)" onClick={() => navigate('payments')} />
                <Stat label="待收" value={<Money v={x.outstanding} />} hint="按已确认合同额逐单计算" tone="var(--c4)" onClick={() => navigate('orders', { ord: '-updated_at' })} />
              </section>
              <div className="sec-label">订单与转化</div>
              <section className="kpis biz-kpis">
                <Stat label="全库订单" value={x.orders} hint="跨全部批次" tone="var(--c1)" onClick={() => navigate('orders')} />
                <Stat label="低竞争" value={x.low} hint="投标 ≤ 10，未知不计" tone="var(--good)" onClick={() => navigate('orders', { max_bids: 10 })} />
                <Stat label="标记快款" value={x.quick} hint="仍需核对付款证据" tone="var(--c4)" onClick={() => navigate('orders', { quick: 'true' })} />
                <Stat label="成交转化" value={`${(x.conversion * 100).toFixed(1)}%`} hint={`已成交及之后阶段 ${x.won} 单`} tone="var(--c2)" />
                <Stat label="在谈估值" est value={<Money v={x.pipeline} />} hint="已报价 + 洽谈中，最近审核报价折算" tone="var(--c5)" onClick={() => navigate('orders', { status: '洽谈中' })} />
              </section>
              <section className="insights biz-ins">
                <div className="card glass">
                  <div className="card-h"><h3>分阶段单量</h3><span>点击查看该状态订单</span></div>
                  <div className="card-b funnel">
                    {stages.map(([s, n]) => (
                      <button key={s} type="button" className="st" data-s={s} onClick={() => navigate('orders', { status: s })} disabled={!n}>
                        <span>{s}</span><span className="track"><i style={{ width: `${Math.max(n ? 4 : 1.5, (n / maxStage) * 100)}%` }} /></span><span className="n num">{n}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="card glass">
                  <div className="card-h"><h3>来源净利润</h3><span>实收，可为负</span></div>
                  <div className="card-b">{bySource.length === 0 ? <Empty title="暂无实收" /> : <Bars rows={bySource} onPick={(name) => { const id = srcId(name); navigate('orders', id ? { source: id } : {}) }} />}</div>
                </div>
                <div className="card glass">
                  <div className="card-h"><h3>月度净利润</h3><span>按发生月（北京时间）</span></div>
                  <div className="card-b">{byMonth.length === 0 ? <Empty title="暂无实收" /> : <Bars rows={byMonth} />}</div>
                </div>
              </section>
              <p className="muted sm">月度数据暂无对应的订单筛选接口，因此不可点击；统计口径以服务端为准。</p>
            </>
          )
        }}
      </Loaded>
    </div>
  )
}

/** 正负双向条形：0 在中间，负值向左 */
function Bars({ rows, onPick }: { rows: [string, number][]; onPick?: (k: string) => void }) {
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)))
  const hasNeg = rows.some(([, v]) => v < 0)
  return (
    <div className={'pnbars' + (hasNeg ? ' neg' : '')}>
      {rows.map(([k, v]) => {
        const w = `${(Math.abs(v) / max) * (hasNeg ? 50 : 100)}%`
        const Tag = onPick ? 'button' : 'div'
        return (
          <Tag key={k} {...(onPick ? { type: 'button' as const, onClick: () => onPick(k) } : {})} className="pnb">
            <span className="nm clip">{k}</span>
            <span className="bar"><i className={v < 0 ? 'n' : 'p'} style={{ width: w }} /></span>
            <Money v={v} />
          </Tag>
        )
      })}
    </div>
  )
}
