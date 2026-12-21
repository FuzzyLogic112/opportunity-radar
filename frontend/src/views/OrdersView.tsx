/** 3 · 全部订单：跨批次搜索筛选，详情关联客户、合同额、历史报价、沟通与收支 */
import { useEffect, useState } from 'react'
import { navigate, num, setParams, useRoute } from '@/app/router'
import { DemoNote, Empty, Loaded, PageHead, Pager, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { Seg } from '@/components/ui/Seg'
import { business, businessMode, MARKET_LABEL, STATUSES, useBiz, useBizChanged, type S } from '@/lib/biz'
import { useClients, useSources } from '@/lib/refs'
import { OrderDetail } from './orders/OrderDetail'

const ORDERINGS = [
  { v: '-score', l: '优先分最高' }, { v: '-hourly_cny', l: '预计时薪最高' }, { v: 'bids', l: '竞争最少' },
  { v: 'hours', l: '工时最短' }, { v: '-updated_at', l: '最近更新' },
]

export default function OrdersView() {
  const { params } = useRoute()
  const q = params.get('q') || ''
  const market = (params.get('market') || '') as '' | 'cn' | 'intl'
  const source = num(params, 'source')
  const client = num(params, 'client')
  const run = num(params, 'run')
  const status = (params.get('status') || '') as S['StatusEnum'] | ''
  const minScore = num(params, 'min_score')
  const maxBids = params.get('max_bids') !== null && /^\d+$/.test(params.get('max_bids')!) ? Number(params.get('max_bids')) : undefined
  const quick = params.get('quick') || ''
  const ordering = params.get('ord') || '-score'
  const page = num(params, 'page') ?? 1
  const openId = num(params, 'id')
  const fromDesk = params.get('from') === 'desk'

  const { dict: src } = useSources()
  const { dict: clients } = useClients()
  const [text, setText] = useState(q)
  useEffect(() => setText(q), [q])
  useEffect(() => { const t = setTimeout(() => { if (text !== q) setParams({ q: text, page: null }) }, 300); return () => clearTimeout(t) }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  const [list, reload] = useBiz((signal) => business.orders.list({
    search: q || undefined, market: market || undefined, source, client, run, status: status || undefined,
    min_score: minScore, max_bids: maxBids, quick: quick === '' ? undefined : quick === 'true', ordering, page,
  }, signal), [q, market, source, client, run, status, minScore, maxBids, quick, ordering, page])
  useBizChanged(['orders', 'payments', 'quotes'], reload)

  const filtered = !!(q || market || source != null || client != null || run != null || status || minScore != null || maxBids != null || quick)
  const clear = () => setParams({ q: null, market: null, source: null, client: null, run: null, status: null, min_score: null, max_bids: null, quick: null, page: null })
  const chip = (label: string, key: string) => <button key={key} type="button" className="fchip" onClick={() => setParams({ [key]: null, page: null })}>{label}<Icon name="close" size={11} /></button>

  if (businessMode === 'unavailable') return (
    <div className="page-in"><PageHead eyebrow="Orders" title="全部订单" sub="跨批次查看全部订单、客户、合同额、报价、沟通与收支。" /><Unavailable what="全部订单" /></div>
  )

  return (
    <div className="page-in">
      <PageHead eyebrow="Orders" title="全部订单" sub="无需选择批次即可查询全库。订单详情可绑定客户、确认合同额，查看历史报价、沟通与收支。" />
      <DemoNote />
      {fromDesk && <div className="banner info"><Icon name="link" size={17} /><div>从今日工作台跳转而来。演示环境中两套数据相互独立，未按工作台订单 ID 定位，请用搜索查找。正式接入后将直接打开同一订单。</div><button className="btn sm" type="button" onClick={() => setParams({ from: null })}>知道了</button></div>}
      <section className="card glass">
        <div className="toolbar biz" role="search">
          <div className="search">
            <Icon name="search" size={14} sw={1.7} />
            <input className="field" type="search" placeholder="搜索订单名称、需求、备注" value={text} onChange={(e) => setText(e.target.value)} aria-label="搜索订单" />
          </div>
          <Seg<'' | 'cn' | 'intl'> label="地区" value={market} onChange={(v) => setParams({ market: v, page: null })} options={[{ value: '', label: '全部' }, { value: 'cn', label: '国内' }, { value: 'intl', label: '海外' }]} />
          <select className="field" aria-label="平台" value={source ?? ''} onChange={(e) => setParams({ source: e.target.value, page: null })}>
            <option value="">全部平台</option>{src?.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className="field" aria-label="状态" value={status} onChange={(e) => setParams({ status: e.target.value, page: null })}>
            <option value="">全部状态</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field" aria-label="客户" value={client ?? ''} onChange={(e) => setParams({ client: e.target.value, page: null })}>
            <option value="">全部客户</option>{clients?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className="field num w-s" type="number" min={0} placeholder="批次 #" aria-label="批次" value={run ?? ''} onChange={(e) => setParams({ run: e.target.value, page: null })} />
          <input className="field num w-s" type="number" min={0} max={100} placeholder="最低分" aria-label="最低优先分" value={minScore ?? ''} onChange={(e) => setParams({ min_score: e.target.value, page: null })} />
          <input className="field num w-s" type="number" min={0} placeholder="投标≤" aria-label="最多投标数" value={maxBids ?? ''} onChange={(e) => setParams({ max_bids: e.target.value, page: null })} />
          <select className="field" aria-label="快款" value={quick} onChange={(e) => setParams({ quick: e.target.value, page: null })}>
            <option value="">快款：全部</option><option value="true">标记快款</option><option value="false">未标记快款</option>
          </select>
          <select className="field" aria-label="排序" value={ordering} onChange={(e) => setParams({ ord: e.target.value, page: null })}>
            {ORDERINGS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          {filtered && <button type="button" className="btn sm plain" onClick={clear}>清除筛选</button>}
        </div>
        {filtered && (
          <div className="fchips">
            {q && chip(`搜索：${q}`, 'q')}{market && chip(MARKET_LABEL[market], 'market')}{source != null && chip(`平台：${src?.byId.get(source)?.name ?? source}`, 'source')}
            {client != null && chip(`客户：${clients?.byId.get(client)?.name ?? client}`, 'client')}{run != null && chip(`批次 #${run}`, 'run')}{status && chip(`状态：${status}`, 'status')}
            {minScore != null && chip(`分数 ≥ ${minScore}`, 'min_score')}{maxBids != null && chip(`投标 ≤ ${maxBids}`, 'max_bids')}{quick && chip(quick === 'true' ? '标记快款' : '未标记快款', 'quick')}
          </div>
        )}
        <Loaded load={list} onRetry={reload} what="订单" rows={6}>
          {(d, refreshing) => d.results.length === 0
            ? <Empty title={filtered ? '没有符合条件的订单' : '订单库还是空的'} action={filtered ? <button className="btn sm" type="button" onClick={clear}>清除筛选</button> : <button className="btn sm primary" type="button" onClick={() => navigate('review')}>去审核候选</button>}>{filtered ? '试试放宽筛选条件。' : '审核并发布精选后，订单会出现在这里。'}</Empty>
            : (
              <>
                <div className={'tbl orders' + (refreshing ? ' dim' : '')} role="table" aria-label="订单">
                  <div className="tr th" role="row"><span>订单</span><span>平台</span><span>状态</span><span className="r">优先分</span><span className="r">投标</span><span className="r">预计时薪</span><span className="r">合同额</span><span>客户</span></div>
                  {d.results.map((o) => {
                    const s = src?.byId.get(o.source)
                    const fast = o.quick && !!o.latest?.proof?.trim()
                    return (
                      <button type="button" className={'tr link' + (openId === o.id ? ' on' : '')} role="row" key={o.id} onClick={() => setParams({ id: o.id }, true)}>
                        <span className="min0"><b className="clip">{o.name}</b>{fast && <span className="tag fast">快款</span>}<small className="muted clip">{o.latest?.title !== o.name ? o.latest?.title : `#${o.id}`}</small></span>
                        <span className="clip">{s?.name ?? o.latest?.site ?? `#${o.source}`}<small className="muted">{MARKET_LABEL[s?.market ?? ''] ?? ''}</small></span>
                        <span><span className="badge st" data-s={o.status}><i />{o.status}</span></span>
                        <span className="r num strong">{o.score}</span>
                        <span className={'r num' + (o.bids == null ? ' muted' : o.bids <= 10 ? ' good-t' : '')}>{o.bids == null ? '未知' : o.bids}</span>
                        <span className="r num">¥{o.hourly_cny}<small className="muted">估算</small></span>
                        <span className="r num">{Number(o.contract_cny || 0) > 0 ? `¥${o.contract_cny}` : <span className="muted">—</span>}</span>
                        <span className="clip">{o.client != null ? clients?.byId.get(o.client)?.name ?? `#${o.client}` : <span className="muted">未绑定</span>}</span>
                      </button>
                    )
                  })}
                </div>
                <Pager count={d.count} page={page} hasNext={!!d.next} onPage={(p) => setParams({ page: p })} />
              </>
            )}
        </Loaded>
      </section>
      {openId != null && <OrderDetail id={openId} onClose={() => setParams({ id: null })} />}
    </div>
  )
}
