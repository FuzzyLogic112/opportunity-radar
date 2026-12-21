/** 业务订单详情：当前快照、状态与备注、客户绑定、合同额、历史报价、沟通记录、收支。只复制话术，不代发消息或投标。 */
import { useEffect, useState } from 'react'
import { addLeaveGuard, navigate } from '@/app/router'
import { Confirm, Drawer, Empty, ErrorBox, Field, Loaded, Money, Skeleton } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/Island'
import { Tabs } from '@/components/ui/Seg'
import { business, businessMode, dec2, emitBiz, errText, fmtTime, KIND_LABEL, MARKET_LABEL, safeUrl, STATUSES, useBiz, useBizChanged, type S } from '@/lib/biz'
import { useClients, useSources } from '@/lib/refs'
import { orderTotals, PaymentForm } from '../payments/PaymentForm'

type Tab = 'overview' | 'quotes' | 'activities' | 'payments'
const ACT_PREFIX: Record<string, string> = { note: '备注', quote: '报价', copy: '复制话术', status: '状态', remind: '提醒', system: '系统' }

export function OrderDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const [o, reload] = useBiz((signal) => business.orders.get(id, signal), [id])
  const [tab, setTab] = useState<Tab>('overview')
  const [payOpen, setPayOpen] = useState(false)
  useBizChanged(['orders'], reload)
  const title = o.state === 'ready' || (o.state === 'loading' && o.data) ? o.data!.name : `订单 #${id}`
  return (
    <Drawer open onClose={onClose} wide title={<div className="min0"><b className="clip">{title}</b><div className="muted sm">业务订单 #{id}</div></div>}>
      <Loaded load={o} onRetry={reload} what="订单详情" rows={6}>
        {(x) => (
          <>
            <Tabs<Tab> value={tab} onChange={setTab} options={[{ value: 'overview', label: '概览' }, { value: 'quotes', label: '报价' }, { value: 'activities', label: '沟通' }, { value: 'payments', label: '收支' }]} />
            {tab === 'overview' && <Overview x={x} />}
            {tab === 'quotes' && <Quotes x={x} />}
            {tab === 'activities' && <Activities x={x} />}
            {tab === 'payments' && <Payments x={x} onAdd={() => setPayOpen(true)} />}
            <PaymentForm open={payOpen} onClose={() => setPayOpen(false)} preset={{ id: x.id, name: x.name, contract_cny: x.contract_cny }} />
          </>
        )}
      </Loaded>
    </Drawer>
  )
}

function Overview({ x }: { x: S['OrderDTO'] }) {
  const { dict: src } = useSources()
  const { dict: clients, error: cErr, reload: reloadClients } = useClients()
  const l = x.latest
  const [status, setStatus] = useState(x.status ?? '待评估')
  const [note, setNote] = useState(x.note ?? '')
  const [client, setClient] = useState<number | null>(x.client ?? null)
  const [contract, setContract] = useState(x.contract_cny ?? '0.00')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirmContract, setConfirmContract] = useState(false)
  useEffect(() => { setStatus(x.status ?? '待评估'); setNote(x.note ?? ''); setClient(x.client ?? null); setContract(x.contract_cny ?? '0.00') }, [x])

  const patch: S['PatchedOrderDTORequest'] = {}
  if (status !== (x.status ?? '待评估')) patch.status = status
  if (note !== (x.note ?? '')) patch.note = note
  if (client !== (x.client ?? null)) patch.client = client
  const contractChanged = Number(contract) !== Number(x.contract_cny ?? 0)
  if (contractChanged) patch.contract_cny = contract.trim() === '' ? '' : dec2(contract)
  const dirty = Object.keys(patch).length > 0
  const contractErr = contractChanged && !(/^\d+(\.\d{1,2})?$/.test(contract.trim())) ? '人民币金额，非负，最多两位小数' : undefined
  useEffect(() => addLeaveGuard(() => (dirty ? '订单修改尚未保存，离开后会丢失。确定离开？' : null)), [dirty])

  async function save() {
    if (!dirty || busy || contractErr) return
    if (contractChanged && !confirmContract) { setConfirmContract(true); return }
    setConfirmContract(false); setBusy(true); setErr(null)
    try {
      await business.orders.update(x.id, patch)
      toast('订单已更新')
      emitBiz('orders', 'clients', 'activities')
    } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(l.message); toast('话术已复制，请自行粘贴到平台') } catch { toast('浏览器不允许自动复制，请手动选择', true) }
  }
  const link = safeUrl(x.url || l.url)
  const fast = l.quick && !!l.proof?.trim()
  const s = src?.byId.get(x.source)

  return (
    <div className="od">
      <div className="od-meta">
        <span className="badge">{s?.name ?? l.site ?? `来源 #${x.source}`}</span>
        <span className="badge plain">{MARKET_LABEL[s?.market ?? ''] ?? ''} {l.currency}</span>
        <span className="badge st" data-s={x.status}><i />{x.status}</span>
        {fast && <span className="badge good"><i />快款（有证据）</span>}
        {l.open ? <span className="badge good"><i />审核时可投</span> : <span className="badge warn"><i />可投性待确认</span>}
        <span className="muted sm">更新 {fmtTime(x.updated_at)}</span>
      </div>
      {l.title && l.title !== x.name && <div className="muted sm">原标题：{l.title}</div>}
      <div className="stats">
        <div className="stat"><div className="k">最近审核报价 · 原币</div><div className="v num">{l.quote || `${l.currency} ${l.price}`}</div><div className="h">{x.hours} 小时 · 汇率 ×{l.fx}</div></div>
        <div className="stat"><div className="k">预计时薪 · 估算</div><div className="v num">¥{x.hourly_cny}/时</div><div className="h">扣 15% 费用与 ¥{l.cost} 成本</div></div>
        <div className="stat"><div className="k">投标竞争</div><div className="v num">{x.bids == null ? '未知' : `${x.bids} 人`}</div><div className="h">{x.bids == null ? '平台未公开，不按 0 计' : x.bids <= 10 ? '低竞争' : ''}</div></div>
        <div className="stat"><div className="k">优先分</div><div className="v num">{x.score}</div><div className="h">发布时按当时权重计算</div></div>
      </div>
      <div className="notes">
        <div className="note warn"><Icon name="warn" size={16} /><div><div className="t">风险</div><p>{l.risk || '—'}</p></div></div>
        <div className={'note' + (fast ? ' good' : '')}><Icon name="bolt" size={16} /><div><div className="t">付款证据</div><p>{l.proof || '没有付款证据'}</p><p className="muted sm">{l.pay}</p></div></div>
      </div>
      <div className="sec"><div className="sec-h"><h3>需求原文</h3><span className="aside">预算 {l.budget || '未注明'} · 发布 {l.when || '—'}</span></div><p className="brief">{l.brief}</p></div>
      <div className="sec">
        <div className="sec-h"><h3>客户语言话术</h3><span className="aside">只复制，不会代你发送</span></div>
        <p className="msg-pre">{l.message}</p>
        <div className="row-gap">
          <button className="btn sm primary" type="button" onClick={copy}><Icon name="copy" />复制话术</button>
          {link && <a className="btn sm" href={link} target="_blank" rel="noopener noreferrer">原始链接<Icon name="ext" /></a>}
          <button className="btn sm plain" type="button" onClick={() => {
            if (businessMode === 'demo') { navigate('workspace'); toast('演示数据：工作台样例与业务订单相互独立，未按 ID 定位', true); return }
            if (navigate('workspace')) requestAnimationFrame(() => dispatchEvent(new CustomEvent('desk:open', { detail: x.id })))
          }}>在今日工作台查看</button>
        </div>
      </div>

      <div className="sec">
        <div className="sec-h"><h3>跟进与签约</h3><span className="aside">状态、客户和合同额相互独立，不会自动联动</span></div>
        {err && <ErrorBox error={err} compact />}
        <div className="form">
          <Field label="状态"><select className="field" value={status} onChange={(e) => setStatus(e.target.value as S['StatusEnum'])}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="客户" error={cErr ?? undefined} hint={<button type="button" className="linkbtn" onClick={() => navigate('clients', { new: 1 })}>新建客户</button>}>
            <div className="row-gap nowrap">
              <select className="field grow" value={client ?? ''} onChange={(e) => setClient(e.target.value ? Number(e.target.value) : null)}>
                <option value="">未绑定</option>
                {clients?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {cErr && <button className="btn sm" type="button" onClick={reloadClients}>重试</button>}
              {client != null && <button className="btn sm plain" type="button" onClick={() => navigate('clients', { id: client })}>查看</button>}
            </div>
          </Field>
          <Field label="确认合同额（人民币）" error={contractErr} hint="签约后填写，用于计算待收；报价只是估算"><input className="field num" inputMode="decimal" value={contract} onChange={(e) => setContract(e.target.value)} /></Field>
          <Field label="备注" wide><textarea className="field" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <div className="row-gap"><span className="grow" />{dirty && <button className="btn sm plain" type="button" onClick={() => { setStatus(x.status ?? '待评估'); setNote(x.note ?? ''); setClient(x.client ?? null); setContract(x.contract_cny ?? '0.00') }}>撤销修改</button>}
          <button className="btn primary" type="button" disabled={!dirty || busy || !!contractErr} onClick={save}>{busy ? '保存中…' : '保存修改'}</button></div>
      </div>
      <Confirm open={confirmContract} title="确认合同额" confirmText="确认并保存" busy={busy} onCancel={() => setConfirmContract(false)} onConfirm={save}>
        <p>将订单「{x.name}」的确认合同额从 <b>¥{x.contract_cny ?? '0.00'}</b> 改为 <b>¥{contract.trim() ? dec2(contract) : '0.00'}</b>（人民币）。</p>
        <p>合同额用于计算待收金额，不会改变订单状态或报价。</p>
      </Confirm>
    </div>
  )
}

function snapshotLine(s: unknown): string | null {
  if (!s || typeof s !== 'object') return null
  const o = s as Record<string, unknown>
  const parts: string[] = []
  if (typeof o.hours === 'number') parts.push(`${o.hours} 小时`)
  if (typeof o.rate === 'number') parts.push(`¥${o.rate}/时（当时估算）`)
  if (o.bids === null) parts.push('投标未知')
  else if (typeof o.bids === 'number') parts.push(`投标 ${o.bids}`)
  if (typeof o.site === 'string') parts.push(o.site)
  return parts.length ? parts.join(' · ') : null
}

function Quotes({ x }: { x: S['OrderDTO'] }) {
  const [q, reload] = useBiz((signal) => business.quotes.list({ order: x.id, ordering: '-id' }, signal), [x.id])
  useBizChanged(['quotes'], reload)
  const [form, setForm] = useState({ currency: x.latest.currency, price: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const dirty = !!(form.price || form.message)
  useEffect(() => addLeaveGuard(() => (dirty ? '新报价尚未保存，离开后会丢失。确定离开？' : null)), [dirty])
  const want = form.price ? `${form.currency} ${String(Number(Number(form.price).toFixed(2)))}` : ''
  const bad = !/^[A-Z]{3}$/.test(form.currency) ? '三位大写币种' : !(Number(form.price) >= 0.01) ? '报价至少 0.01' : !form.message.trim() ? '请填写话术' : !form.message.includes(want) ? `话术需包含「${want}」` : null
  async function add() {
    if (bad || busy) return
    setBusy(true); setErr(null)
    try {
      await business.quotes.create({ order: x.id, currency: form.currency, price: dec2(form.price), message: form.message })
      setForm({ currency: x.latest.currency, price: '', message: '' })
      toast('已记录一条手工报价'); emitBiz('quotes', 'orders')
    } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  return (
    <div className="od">
      <Loaded load={q} onRetry={reload} what="历史报价" rows={3}>
        {(d) => d.results.length === 0 ? <Empty title="还没有报价记录" /> : (
          <ul className="timeline">{d.results.map((r) => {
            const line = snapshotLine(r.snapshot)
            return (
              <li key={r.id} data-k="quote">
                <small>{fmtTime(r.created_at)} · {r.run != null ? <button type="button" className="linkbtn" onClick={() => navigate('orders', { run: r.run })}>批次 #{r.run}</button> : '手工报价'}</small>
                <p><b className="num">{r.currency} {r.price}</b>{line ? <span className="muted"> · {line}</span> : r.run == null ? <span className="muted"> · 无完整快照</span> : null}</p>
                <p className="msg-pre sm">{r.message}</p>
                <button className="btn sm plain" type="button" onClick={async () => { try { await navigator.clipboard.writeText(r.message); toast('已复制这条报价话术') } catch { toast('请手动复制', true) } }}><Icon name="copy" />复制</button>
              </li>
            )
          })}</ul>
        )}
      </Loaded>
      <div className="sec">
        <div className="sec-h"><h3>记录一条手工报价</h3><span className="aside">只保存记录，不会发送给客户</span></div>
        {err && <ErrorBox error={err} compact />}
        <div className="form">
          <Field label="币种"><input className="field mono" maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} /></Field>
          <Field label="报价（原币）"><input className="field num" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          <Field label="话术" wide hint={want ? <>需包含「{want}」 <button type="button" className="linkbtn" onClick={() => setForm({ ...form, message: form.message ? `${form.message.trimEnd()} ${want}` : want })}>插入</button></> : undefined}>
            <textarea className="field" rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
        </div>
        <div className="row-gap"><span className="muted sm grow">{dirty && bad}</span><button className="btn primary sm" type="button" disabled={!!bad || busy} onClick={add}>{busy ? '保存中…' : '保存报价记录'}</button></div>
      </div>
    </div>
  )
}

function Activities({ x }: { x: S['OrderDTO'] }) {
  const [a, reload] = useBiz((signal) => business.activities.list({ order: x.id, ordering: '-id' }, signal), [x.id])
  useBizChanged(['activities', 'orders'], reload)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => addLeaveGuard(() => (body.trim() ? '沟通记录尚未保存，离开后会丢失。确定离开？' : null)), [body])
  async function add() {
    if (!body.trim() || busy) return
    setBusy(true); setErr(null)
    try { await business.activities.create({ order: x.id, body: body.trim() }); setBody(''); toast('已记录'); emitBiz('activities') } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  const parse = (b: string) => { const m = /^([a-z]+)\|([\s\S]*)$/.exec(b); return m && ACT_PREFIX[m[1]] ? { kind: m[1], label: ACT_PREFIX[m[1]], text: m[2] } : { kind: 'note', label: '', text: b } }
  return (
    <div className="od">
      <div className="sec" style={{ marginTop: 0 }}>
        {err && <ErrorBox error={err} compact />}
        <textarea className="field" rows={3} placeholder="记录对方回复、约定的交期或报价调整（只保存在系统内）" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="row-gap"><span className="grow" /><button className="btn sm primary" type="button" disabled={!body.trim() || busy} onClick={add}>{busy ? '保存中…' : '添加记录'}</button></div>
      </div>
      <Loaded load={a} onRetry={reload} what="沟通记录" rows={3}>
        {(d) => d.results.length === 0 ? <Empty title="暂无沟通记录" /> : (
          <ul className="timeline">{d.results.map((r) => { const p = parse(r.body); return <li key={r.id} data-k={p.kind}><small>{fmtTime(r.created_at)}{p.label && ` · ${p.label}`}</small><p>{p.text}</p></li> })}</ul>
        )}
      </Loaded>
    </div>
  )
}

function Payments({ x, onAdd }: { x: S['OrderDTO']; onAdd: () => void }) {
  const [p, reload] = useBiz((signal) => business.payments.list({ order: x.id, ordering: '-occurred_at' }, signal), [x.id])
  useBizChanged(['payments'], reload)
  if (p.state === 'loading' && !p.data) return <Skeleton rows={3} />
  return (
    <div className="od">
      <div className="row-gap"><span className="muted sm grow">按订单记录收入、退款、手续费、AI 成本和其他成本。</span><button className="btn sm primary" type="button" onClick={onAdd}><Icon name="plus" />记一笔</button></div>
      <Loaded load={p} onRetry={reload} what="收支" rows={3}>
        {(d) => {
          const complete = !d.next
          const t = orderTotals(d.results)
          const contract = Number(x.contract_cny || 0)
          return (
            <>
              {complete ? (
                <div className="stats">
                  <div className="stat"><div className="k">合同额（确认）</div><div className="v"><Money v={contract} /></div></div>
                  <div className="stat"><div className="k">净收入（实收）</div><div className="v"><Money v={t.net} /></div><div className="h">收入减退款</div></div>
                  <div className="stat"><div className="k">支出</div><div className="v"><Money v={t.exp} /></div><div className="h">手续费 + AI + 其他成本</div></div>
                  <div className="stat"><div className="k">利润 / 待收</div><div className="v"><Money v={t.profit} /></div><div className="h">待收 {contract > 0 ? <Money v={Math.max(0, contract - t.net)} /> : '未填合同额'}</div></div>
                </div>
              ) : <div className="banner warn"><Icon name="warn" size={17} /><div>流水超过一页，只显示最近记录，不计算合计。</div></div>}
              {d.results.length === 0 ? <Empty title="暂无收支记录" /> : (
                <ul className="mini-list">{d.results.map((r) => <li key={r.id}><span className={'kind-t k-' + r.kind}>{KIND_LABEL[r.kind]}</span><Money v={(r.kind === 'income' ? 1 : -1) * Number(r.amount_cny)} sign /><span className="muted">{fmtTime(r.occurred_at)}</span><span className="muted clip">{r.note}</span></li>)}</ul>
              )}
              <div className="row-gap"><button className="btn sm plain" type="button" onClick={() => navigate('payments', { order: x.id })}>在收支台账中查看<Icon name="right" /></button></div>
            </>
          )
        }}
      </Loaded>
    </div>
  )
}
