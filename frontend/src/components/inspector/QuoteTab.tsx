import { useEffect, useState } from 'react'
import { toast } from '@/components/ui/Island'
import { Icon } from '@/components/ui/Icon'
import { fmt, isLatin, relTime, replaceQuoteInMessage } from '@/domain/format'
import { hourlyRate, validateQuote } from '@/domain/scoring'
import { api } from '@/services'
import type { Order, QuoteRecord } from '@/types/models'

/** 报价计算器 + 客户话术编辑（只复制，不发送） + 报价历史 */
export function QuoteTab({ x, onSaved }: { x: Order; onSaved: () => void }) {
  const [price, setPrice] = useState(x.price)
  const [hours, setHours] = useState(x.hours)
  const [cost, setCost] = useState(x.cost)
  const [msg, setMsg] = useState(x.message)
  const [copied, setCopied] = useState(false)
  const [history, setHistory] = useState<QuoteRecord[] | null>(null)
  const [histErr, setHistErr] = useState<string | null>(null)
  const [histNonce, setHistNonce] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setPrice(x.price); setHours(x.hours); setCost(x.cost); setMsg(x.message); setCopied(false)
  }, [x.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true
    setHistory(null); setHistErr(null)
    api.orders.listQuotes(x.id).then((h) => { if (live) setHistory(h) }).catch((e: Error) => { if (live) setHistErr(e.message || '读取失败') })
    return () => { live = false }
  }, [x.id, histNonce])

  const err = validateQuote(price, x.fx, cost, hours)
  const rate = err ? 0 : hourlyRate(price, x.fx, cost, hours)
  const delta = rate - x.rate
  const income = Math.round(price * x.fx * 0.85 - cost)
  const edited = msg !== x.message
  const min = Math.max(1, Math.round(x.price * 0.5)), max = Math.round(x.price * 2)

  function applyToMessage() {
    const next = replaceQuoteInMessage(msg, x.currency, x.price, price)
    if (next === msg) { toast('话术里没找到原报价金额，请手动修改', true); return }
    setMsg(next); toast(`话术报价已更新为 ${x.currency} ${price}`)
  }
  async function copy() {
    try { await navigator.clipboard.writeText(msg); setCopied(true); toast('话术已复制，可粘贴到平台私信'); void api.orders.logEvent(x.id, 'copy', `复制报价话术（${x.currency} ${price}）`) }
    catch { toast('浏览器不允许自动复制，请手动选中后 Ctrl+C', true) }
    setTimeout(() => setCopied(false), 2200)
  }
  async function saveQuote() {
    if (err) return
    setSaving(true)
    try {
      const r = await api.orders.saveQuote(x.id, { price, hours, cost, message: msg })
      setHistory((h) => [r, ...(h ?? [])]); toast('报价已记录'); onSaved()
    } catch (e) { toast((e as Error).message, true) } finally { setSaving(false) }
  }

  return (
    <>
      <div className="sec" style={{ marginTop: 6 }}>
        <div className="sec-h"><h3>报价计算器</h3><span className="aside">实时估算，正式分数以后端为准</span></div>
        <div className="calc">
          <div className="calc-grid">
            <label>报价（{x.currency}）<input className="field num" type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} /></label>
            <label>工时（小时）<input className="field num" type="number" min={0.5} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} /></label>
            <label>额外成本（¥）<input className="field num" type="number" min={0} value={cost} onChange={(e) => setCost(Number(e.target.value))} /></label>
          </div>
          <input className="range" type="range" min={min} max={max} value={Math.min(max, Math.max(min, price))} onChange={(e) => setPrice(Number(e.target.value))} aria-label="拖动调整报价" />
          <div className="calc-out">
            <div><div className="aside" style={{ fontSize: 11.5, color: 'var(--muted)' }}>预计时薪</div><div className="big num">¥{fmt(rate)}<small style={{ fontSize: 13, color: 'var(--muted)' }}> /时</small></div></div>
            <span className={'delta num ' + (delta > 0 ? 'up' : delta < 0 ? 'down' : 'eq')}>{delta > 0 ? '+' : ''}{fmt(delta)} vs 原估算</span>
            <div className="grow" />
            <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--muted)' }}>税后到手约<br /><b className="num" style={{ color: 'var(--text)', fontSize: 15 }}>¥{fmt(Math.max(0, income))}</b></div>
          </div>
          {err && <div className="warnline">{err}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn sm" type="button" onClick={applyToMessage} disabled={!!err || price === x.price}><Icon name="calc" />写入话术</button>
            <button className="btn sm" type="button" onClick={() => { setPrice(x.price); setHours(x.hours); setCost(x.cost) }}>重置</button>
            <button className="btn sm primary" type="button" onClick={saveQuote} disabled={!!err || saving}>{saving ? '记录中…' : '记录此报价'}</button>
          </div>
        </div>
      </div>

      <div className="sec">
        <div className="sec-h"><h3>给客户的报价话术</h3><span className="aside">{isLatin(x.message) ? '英文 · 客户语言' : '中文 · 客户语言'}</span></div>
        <div className="msgbox">
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={7} aria-label="报价话术" spellCheck={false} lang={isLatin(x.message) ? 'en' : 'zh'} />
          <div className="msgbar">
            <span className="num">{msg.length} 字{edited && <span className="edited"> · 已编辑（仅本次）</span>}</span>
            <span className="grow" />
            {edited && <button className="btn sm plain" type="button" onClick={() => setMsg(x.message)}>恢复原稿</button>}
            <button className={'btn sm primary copy' + (copied ? ' done' : '')} type="button" onClick={copy} data-copy>
              <span className="ic"><Icon className="cp" name="copy" sw={1.7} /><Icon className="ok" name="check" sw={2.2} /></span>{copied ? '已复制' : '复制话术'}
            </button>
          </div>
        </div>
        <div className="foot">仅用于复制，不会自动联系客户；切换订单后恢复原稿。</div>
      </div>

      <div className="sec">
        <div className="sec-h"><h3>报价记录</h3><span className="aside">{history ? `${history.length} 条` : histErr ? '读取失败' : '加载中…'}</span></div>
        {histErr && <div className="errbox compact" role="alert"><span className="grow">报价记录读取失败：{histErr}</span><button className="btn sm" type="button" onClick={() => setHistNonce((n) => n + 1)}>重试</button></div>}
        {history && history.length === 0 && <div className="foot">还没有记录。调整后点「记录此报价」保存，便于回看与对账。</div>}
        {history && history.length > 0 && (
          <ul className="timeline">
            {history.map((h) => <li key={h.id} data-k="quote"><small>{relTime(h.createdAt)}</small><p>{h.currency} {h.price} · {h.hours} 小时 · 成本 ¥{h.cost} · 预计 ¥{h.rate}/时</p></li>)}
          </ul>
        )}
      </div>
    </>
  )
}
