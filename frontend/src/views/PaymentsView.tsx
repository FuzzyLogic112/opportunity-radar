/** 5 · 收支台账：按订单与类型筛选、按时间排序，确认后入账，可回到订单 */
import { useState } from 'react'
import { num, setParams, useRoute, navigate } from '@/app/router'
import { DemoNote, Empty, Loaded, Money, PageHead, Pager, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { business, businessMode, fmtTime, KIND_LABEL, useBiz, useBizChanged, type S } from '@/lib/biz'
import { PaymentForm } from './payments/PaymentForm'

const KINDS: S['KindEnum'][] = ['income', 'refund', 'fee', 'ai', 'cost']

export default function PaymentsView() {
  const { params } = useRoute()
  const order = num(params, 'order')
  const kind = (params.get('kind') || '') as S['KindEnum'] | ''
  const ordering = params.get('ord') || '-occurred_at'
  const page = num(params, 'page') ?? 1
  const [formOpen, setFormOpen] = useState(params.get('new') === '1')

  const [list, reload] = useBiz((signal) => business.payments.list({ order, kind: kind || undefined, ordering, page }, signal), [order, kind, ordering, page])
  useBizChanged(['payments'], reload)
  const [ord] = useBiz((signal) => (order != null ? business.orders.get(order, signal) : Promise.resolve(null)), [order])
  // 列表里显示订单名称：只读取当前页涉及的订单（去重）
  const ids = list.state === 'ready' ? [...new Set(list.data.results.map((p) => p.order))].join(',') : ''
  const [names] = useBiz(async (signal) => {
    const m = new Map<number, string>()
    await Promise.all(ids.split(',').filter(Boolean).map(Number).map((id) => business.orders.get(id, signal).then((o) => m.set(id, o.name)).catch(() => undefined)))
    return m
  }, [ids], !!ids)

  if (businessMode === 'unavailable') return <div className="page-in"><PageHead eyebrow="Ledger" title="收支台账" sub="按订单记录收入、退款、手续费、AI 成本和其他成本。" /><Unavailable what="收支台账" /></div>

  const preset = ord.state === 'ready' && ord.data ? { id: ord.data.id, name: ord.data.name, contract_cny: ord.data.contract_cny } : undefined
  return (
    <div className="page-in">
      <PageHead eyebrow="Ledger" title="收支台账" sub="每笔都挂在订单上。金额一律填正数，退款、手续费和成本按类型计入；入账前会让你核对。"
        actions={<button className="btn primary" type="button" onClick={() => setFormOpen(true)}><Icon name="plus" />记一笔</button>} />
      <DemoNote />
      <section className="card glass">
        <div className="toolbar biz">
          <div className="seg-wrap">
            <button type="button" className="fchip-t" aria-pressed={!kind} onClick={() => setParams({ kind: null, page: null })}>全部</button>
            {KINDS.map((k) => <button key={k} type="button" className="fchip-t" aria-pressed={kind === k} onClick={() => setParams({ kind: k, page: null })}>{KIND_LABEL[k]}</button>)}
          </div>
          <select className="field" aria-label="排序" value={ordering} onChange={(e) => setParams({ ord: e.target.value, page: null })}>
            <option value="-occurred_at">发生时间：最新</option><option value="occurred_at">发生时间：最早</option><option value="-amount_cny">金额：最大</option>
          </select>
          {order != null && (
            <span className="fchips inline">
              <button type="button" className="fchip" onClick={() => setParams({ order: null, page: null })}>订单：{ord.state === 'ready' && ord.data ? ord.data.name : `#${order}`}<Icon name="close" size={11} /></button>
              <button type="button" className="btn sm plain" onClick={() => navigate('orders', { id: order })}>打开订单<Icon name="right" /></button>
            </span>
          )}
        </div>
        <Loaded load={list} onRetry={reload} what="收支" rows={5}>
          {(d) => d.results.length === 0 ? <Empty title={order != null || kind ? '没有符合条件的流水' : '还没有收支记录'} action={<button className="btn sm primary" type="button" onClick={() => setFormOpen(true)}>记一笔</button>} /> : (
            <>
              <div className="tbl ledger" role="table" aria-label="收支流水">
                <div className="tr th" role="row"><span>发生时间</span><span>类型</span><span className="r">金额（¥）</span><span>订单</span><span>备注</span></div>
                {d.results.map((p) => (
                  <div className="tr" role="row" key={p.id}>
                    <span className="muted">{fmtTime(p.occurred_at, true)}</span>
                    <span><span className={'kind-t k-' + p.kind}>{KIND_LABEL[p.kind]}</span></span>
                    <span className="r"><Money v={(p.kind === 'income' ? 1 : -1) * Number(p.amount_cny)} sign /></span>
                    <span className="clip"><button type="button" className="linkbtn" onClick={() => navigate('orders', { id: p.order })}>{names.state === 'ready' ? names.data.get(p.order) ?? `订单 #${p.order}` : `订单 #${p.order}`}</button></span>
                    <span className="clip muted">{p.note || '—'}</span>
                  </div>
                ))}
              </div>
              <Pager count={d.count} page={page} hasNext={!!d.next} onPage={(n) => setParams({ page: n })} />
              <p className="muted sm">此处为流水明细；全库合计请看经营总览，不以当前页流水代替总额。</p>
            </>
          )}
        </Loaded>
      </section>
      <PaymentForm open={formOpen} onClose={() => { setFormOpen(false); if (params.get('new')) setParams({ new: null }) }} preset={preset} />
    </div>
  )
}
