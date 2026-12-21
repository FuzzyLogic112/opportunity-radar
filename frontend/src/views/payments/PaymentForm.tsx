/** 记一笔：选订单 → 类型、正金额、发生时间、备注 → 确认摘要 → 入账。防连点、超时查账、提示疑似重复。 */
import { useEffect, useMemo, useState, useRef } from 'react'
import { addLeaveGuard } from '@/app/router'
import { Drawer, ErrorBox, Field, Money } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/Island'
import { business, DEMO, dec2, emitBiz, errText, fieldErrors, fmtTime, fromLocalInput, KIND_LABEL, RadarError, toLocalInput, type S } from '@/lib/biz'

type Kind = S['KindEnum']
const KINDS: Kind[] = ['income', 'refund', 'fee', 'ai', 'cost']
const SIGN: Record<Kind, 1 | -1> = { income: 1, refund: -1, fee: -1, ai: -1, cost: -1 }

export interface OrderPick { id: number; name: string; contract_cny?: string }

/** 某订单的收支合计（只有读到全部流水时才给出合计） */
export function orderTotals(list: S['Payment'][]) {
  let net = 0, exp = 0
  for (const p of list) {
    const a = Number(p.amount_cny)
    if (p.kind === 'income') net += a
    else if (p.kind === 'refund') net -= a
    else exp += a
  }
  return { net, exp, profit: net - exp }
}

export function PaymentForm({ open, onClose, preset, onDone }: { open: boolean; onClose: () => void; preset?: OrderPick; onDone?: (p: S['Payment']) => void }) {
  const pending = useRef<{key:string,body:S['PaymentRequest']} | null>(null)
  const [order, setOrder] = useState<OrderPick | null>(preset ?? null)
  const [kind, setKind] = useState<Kind | ''>('')
  const [amount, setAmount] = useState('')
  const [at, setAt] = useState(() => toLocalInput(new Date().toISOString()))
  const [note, setNote] = useState('')
  const [step, setStep] = useState<'edit' | 'confirm' | 'uncertain'>('edit')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ferr, setFerr] = useState<Record<string, string>>({})
  const [history, setHistory] = useState<{ list: S['Payment'][]; complete: boolean } | null>(null)
  const [histErr, setHistErr] = useState<string | null>(null)

  useEffect(() => { if (open) { pending.current = null; setOrder(preset ?? null); setKind(''); setAmount(''); setAt(toLocalInput(new Date().toISOString())); setNote(''); setStep('edit'); setErr(null); setFerr({}); setHistory(null) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = open && step !== 'uncertain' && (!!kind || !!amount || !!note || (!preset && !!order))
  useEffect(() => addLeaveGuard(() => (dirty ? '记账表单尚未提交，离开后内容会丢失。确定离开？' : null)), [dirty])

  const localErr = useMemo(() => {
    const e: Record<string, string> = {}
    if (!order) e.order = '请选择订单'
    if (!kind) e.kind = '请选择类型'
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()) || Number(amount) < 0.01) e.amount = '正数，最多两位小数，至少 0.01'
    if (!at) e.at = '请选择实际发生时间'
    return e
  }, [order, kind, amount, at])

  async function loadHistory(o: OrderPick) {
    setHistErr(null)
    try {
      const r = await business.payments.list({ order: o.id, ordering: '-id' })
      setHistory({ list: r.results, complete: !r.next })
    } catch (e) { setHistErr(errText(e)) }
  }

  function toConfirm() {
    if (Object.keys(localErr).length) { setFerr(localErr); return }
    setFerr({}); setErr(null); setStep('confirm')
    void loadHistory(order!)
  }

  async function submit() {
    if (busy || !order || !kind) return
    setBusy(true); setErr(null)
    try {
      const body = { order: order.id, kind, amount_cny: dec2(amount), occurred_at: fromLocalInput(at) ?? undefined, note: note.trim() }
      if (!pending.current || step !== 'uncertain' && JSON.stringify(body)!==JSON.stringify(pending.current.body)) {
        pending.current = { key: crypto.randomUUID(), body }
      }
      const p = await business.payments.create(pending.current.body, DEMO ? undefined : pending.current.key)
      toast(`已入账：${KIND_LABEL[kind]} ¥${dec2(amount)}`)
      emitBiz('payments', 'orders')
      onDone?.(p)
      onClose()
    } catch (e) {
      if (e instanceof RadarError && e.status < 500) { setErr(errText(e)); setFerr(fieldErrors(e)); setStep('edit') }
      else { setStep('uncertain'); void loadHistory(order) } // 超时或断网：结果待核实，引导查账，不自动重试
    } finally { setBusy(false) }
  }

  const dup = history?.list.find((p) => p.kind === kind && Number(p.amount_cny) === Number(amount) && Date.now() - Date.parse(p.created_at) < 15 * 60_000)
  const totals = history?.complete ? orderTotals(history.list) : null
  const contract = Number(order?.contract_cny || 0)
  const delta = kind ? SIGN[kind] * Number(amount || 0) : 0

  return (
    <Drawer open={open} onClose={() => { if (busy) return; if (dirty && step === 'edit' && !confirm('记账表单尚未提交，关闭后内容会丢失。继续？')) return; onClose() }}
      title={<b>{step === 'confirm' ? '确认入账' : step === 'uncertain' ? '结果待核实' : '记一笔收支'}</b>}
      footer={step === 'edit' ? (
        <div className="row-gap"><span className="grow" /><button className="btn" type="button" onClick={onClose}>取消</button><button className="btn primary" type="button" onClick={toConfirm}>下一步：核对</button></div>
      ) : step === 'confirm' ? (
        <div className="row-gap"><button className="btn" type="button" disabled={busy} onClick={() => setStep('edit')}>返回修改</button><span className="grow" /><button className="btn primary" type="button" disabled={busy} onClick={submit}>{busy ? '入账中…' : '确认入账'}</button></div>
      ) : (
        <div className="row-gap"><span className="grow" /><button className="btn" type="button" onClick={() => order && loadHistory(order)}>再次查账</button>{!DEMO && pending.current && <button className="btn" type="button" disabled={busy} onClick={() => { if (confirm('用相同凭据重新提交这笔流水？已入账时不会重复计入。')) void submit() }}>原单重试</button>}<button className="btn primary" type="button" onClick={() => { emitBiz('payments', 'orders'); onClose() }}>完成</button></div>
      )}>
      {err && <ErrorBox error={err} />}
      {step === 'edit' && (
        <div className="form">
          <Field label="订单" error={ferr.order} wide>{preset ? <div className="field ro">{preset.name} <span className="muted">#{preset.id}</span></div> : <OrderPicker value={order} onChange={setOrder} />}</Field>
          <div className="fld wide">
            <span className="fl">类型</span>
            <div className="kinds" role="radiogroup" aria-label="类型">
              {KINDS.map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} className={'kind' + (kind === k ? ' on' : '')} data-k={k} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
            </div>
            {ferr.kind && <span className="fe">{ferr.kind}</span>}
          </div>
          <Field label="金额（人民币，填正数）" error={ferr.amount || ferr.amount_cny} hint="退款、手续费和成本也填正数，系统按类型计入"><input className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="100.00" /></Field>
          <Field label="实际发生时间（北京时间）" error={ferr.at || ferr.occurred_at}><input className="field" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
          <Field label="备注" wide><input className="field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="如：平台结算单号、到账渠道" /></Field>
          <p className="muted sm wide">当前服务不支持撤销或编辑流水，请核对后再提交。</p>
        </div>
      )}
      {step !== 'edit' && order && kind && (
        <>
          <div className="confirm-sum">
            <div className={'big num ' + (delta >= 0 ? 'good-t' : 'bad-t')}>{KIND_LABEL[kind]} {delta >= 0 ? '+' : '−'}¥{dec2(amount)}</div>
            <dl className="kv">
              <dt>订单</dt><dd>{order.name} <span className="muted">#{order.id}</span></dd>
              <dt>发生时间</dt><dd>{fmtTime(fromLocalInput(at), true)}</dd>
              {note && <><dt>备注</dt><dd>{note}</dd></>}
            </dl>
          </div>
          {step === 'uncertain' && <div className="banner warn" role="alert"><Icon name="warn" size={17} /><div><b>结果待核实</b>　请求超时或网络中断，无法确定是否已入账。请查看下方该订单的最新流水，确认没有这笔后再重新记账，避免重复。</div></div>}
          {histErr && <ErrorBox error={`读取该订单流水失败：${histErr}`} onRetry={() => loadHistory(order)} compact />}
          {dup && step === 'confirm' && <div className="banner warn" role="alert"><Icon name="warn" size={17} /><div><b>疑似重复</b>　{fmtTime(dup.created_at)} 已记过一笔相同类型和金额的{KIND_LABEL[dup.kind]}。确认不是重复再入账。</div></div>}
          {step === 'confirm' && totals && (
            <div className="impact">
              <div><span className="muted sm">该订单净收入</span><b className="num"><Money v={totals.net} /> → <Money v={totals.net + (kind === 'income' ? Number(amount) : kind === 'refund' ? -Number(amount) : 0)} /></b></div>
              <div><span className="muted sm">该订单利润</span><b className="num"><Money v={totals.profit} /> → <Money v={totals.profit + delta} /></b></div>
              {contract > 0 && <div><span className="muted sm">该订单待收</span><b className="num"><Money v={Math.max(0, contract - totals.net)} /> → <Money v={Math.max(0, contract - totals.net - (kind === 'income' ? Number(amount) : kind === 'refund' ? -Number(amount) : 0))} /></b></div>}
            </div>
          )}
          {step === 'confirm' && history && !history.complete && <p className="muted sm">该订单流水较多，未计算合计。</p>}
          {history && (
            <div className="sec">
              <div className="sec-h"><h3>该订单最近流水</h3><span className="aside">{history.list.length} 条</span></div>
              {history.list.length === 0 ? <div className="muted sm">暂无流水</div> : (
                <ul className="mini-list">{history.list.slice(0, 6).map((p) => <li key={p.id}><span>{KIND_LABEL[p.kind]}</span><Money v={SIGN[p.kind] * Number(p.amount_cny)} sign /><span className="muted">{fmtTime(p.occurred_at)}</span><span className="muted clip">{p.note}</span></li>)}</ul>
              )}
            </div>
          )}
        </>
      )}
    </Drawer>
  )
}

function OrderPicker({ value, onChange }: { value: OrderPick | null; onChange: (o: OrderPick | null) => void }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<S['OrderDTO'][] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (value) return
    const ac = new AbortController()
    const t = setTimeout(() => {
      business.orders.list({ search: q || undefined, ordering: '-updated_at' }, ac.signal).then((r) => { setRes(r.results.slice(0, 8)); setErr(null) }).catch((e) => { if (!ac.signal.aborted) setErr(errText(e)) })
    }, 250)
    return () => { clearTimeout(t); ac.abort() }
  }, [q, value])
  if (value) return <div className="field ro">{value.name} <span className="muted">#{value.id}</span><button className="linkbtn" type="button" onClick={() => onChange(null)}>更换</button></div>
  return (
    <div className="picker">
      <input className="field" placeholder="搜索订单名称" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {err && <div className="fe">{err}</div>}
      <ul>{res?.map((o) => <li key={o.id}><button type="button" onClick={() => onChange({ id: o.id, name: o.name, contract_cny: o.contract_cny })}><b>{o.name}</b><span className="muted">#{o.id} · {o.status} · 合同 ¥{o.contract_cny ?? '0.00'}</span></button></li>)}
        {res && res.length === 0 && <li className="muted sm">没有匹配的订单</li>}</ul>
    </div>
  )
}
