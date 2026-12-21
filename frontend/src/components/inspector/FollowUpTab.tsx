import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from '@/components/ui/Island'
import { relTime } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'
import { api } from '@/services'
import { LEAD_STATES, type LeadEvent, type LeadStatus, type Order } from '@/types/models'

/** 未保存的跟进编辑：切换订单时保留，保存成功后清除 */
const drafts = new Map<number, { status: LeadStatus; note: string; remindAt: string | null }>()
export const hasDrafts = () => drafts.size > 0

const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function FollowUpTab({ x }: { x: Order }) {
  const s = useRadar()
  const d0 = drafts.get(x.id)
  const [status, setStatus] = useState<LeadStatus>(d0?.status ?? x.status)
  const [note, setNote] = useState(d0?.note ?? x.note ?? '')
  const [remindAt, setRemind] = useState<string | null>(d0?.remindAt ?? x.remindAt ?? null)
  const [tip, setTip] = useState<{ cls: string; text: string }>(d0 ? { cls: 'dirty', text: '有未保存的修改' } : { cls: '', text: '' })
  const [saving, setSaving] = useState(false)
  const [events, setEvents] = useState<LeadEvent[] | null>(null)
  const [evErr, setEvErr] = useState<string | null>(null)
  const [evNonce, setEvNonce] = useState(0)
  const btn = useRef<HTMLButtonElement>(null)
  const form = useRef<HTMLFormElement>(null)

  const dirty = status !== x.status || note !== (x.note ?? '') || (remindAt ?? null) !== (x.remindAt ?? null)

  useEffect(() => {
    let live = true
    setEvents(null); setEvErr(null)
    api.orders.listEvents(x.id).then((e) => live && setEvents(e)).catch((e: Error) => live && setEvErr(e.message || '读取失败'))
    return () => { live = false }
  }, [x.id, evNonce])

  useEffect(() => {
    if (dirty) { drafts.set(x.id, { status, note, remindAt }); setTip((t) => (t.cls === 'err' ? t : { cls: 'dirty', text: '有未保存的修改' })) }
    else { drafts.delete(x.id); setTip((t) => (t.cls === 'dirty' ? { cls: '', text: '' } : t)) }
  }, [status, note, remindAt, dirty, x.id])

  useEffect(() => {
    const f = () => form.current?.requestSubmit()
    window.addEventListener('radar:save', f)
    return () => window.removeEventListener('radar:save', f)
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true); setTip({ cls: '', text: '保存中…' })
    try {
      const r = await s.saveLead(x.id, { status, note, remindAt })
      drafts.delete(x.id)
      setStatus(r.status); setNote(r.note); setRemind(r.remindAt ?? null)
      setTip({ cls: 'ok', text: '已保存' })
      toast(`跟进已更新 · ${r.status}`)
      api.orders.listEvents(x.id).then(setEvents).catch(() => undefined)
    } catch (err) {
      setTip({ cls: 'err', text: `保存失败，修改已保留：${(err as Error).message}` })
      btn.current?.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 420 })
      toast('保存失败，修改已保留', true)
    } finally { setSaving(false) }
  }

  const quick = (h: number) => setRemind(new Date(Date.now() + h * 3600_000).toISOString())

  return (
    <>
      <form ref={form} onSubmit={submit} noValidate className="sec" style={{ marginTop: 6 }}>
        <div className="sec-h"><h3>跟进状态</h3><span className="aside">同一链接跨批次共享</span></div>
        <fieldset className="states"><legend className="sr">跟进状态</legend>
          {LEAD_STATES.map((st) => (
            <label key={st} className="st" data-s={st}>
              <input type="radio" name="status" value={st} checked={status === st} onChange={() => setStatus(st)} />
              <span><i />{st}</span>
            </label>
          ))}
        </fieldset>
        <textarea className="field" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} aria-label="备注"
          placeholder="记录对方回复、约定交期或实收金额" onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); form.current?.requestSubmit() } }} />
        <div className={'counter num' + (note.length >= 2000 ? ' max' : '')}>{note.length} / 2000</div>
        <div className="remind">
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>下次跟进</span>
          <input className="field" type="datetime-local" value={toLocalInput(remindAt)} onChange={(e) => setRemind(e.target.value ? new Date(e.target.value).toISOString() : null)} aria-label="下次跟进时间" />
          <span className="quick">
            <button className="btn sm" type="button" onClick={() => quick(3)}>3 小时后</button>
            <button className="btn sm" type="button" onClick={() => quick(24)}>明天</button>
            {remindAt && <button className="btn sm plain" type="button" onClick={() => setRemind(null)}>清除</button>}
          </span>
        </div>
        <div className="savebar">
          <span className={'tip ' + tip.cls} role="status">{tip.text}</span>
          {dirty && <button className="btn sm plain" type="button" onClick={() => { setStatus(x.status); setNote(x.note ?? ''); setRemind(x.remindAt ?? null) }}>撤销修改</button>}
          <button ref={btn} className={'btn primary' + (saving ? ' busy' : '')} id="save" type="submit" disabled={saving}><span className="spin" />保存跟进</button>
        </div>
      </form>
      <div className="sec">
        <div className="sec-h"><h3>跟进时间线</h3><span className="aside">{events ? `${events.length} 条` : evErr ? '读取失败' : '加载中…'}</span></div>
        {evErr && <div className="errbox compact" role="alert"><span className="grow">时间线读取失败：{evErr}</span><button className="btn sm" type="button" onClick={() => setEvNonce((n) => n + 1)}>重试</button></div>}
        {events && events.length === 0 && <div className="foot">还没有记录。保存跟进、记录报价或复制话术都会出现在这里。</div>}
        {events && events.length > 0 && (
          <ul className="timeline">
            {events.map((e) => <li key={e.id} data-k={e.kind}><small>{relTime(e.at)} · {e.actor}</small><p>{e.text}</p></li>)}
          </ul>
        )}
      </div>
    </>
  )
}
