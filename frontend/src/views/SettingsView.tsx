/** 8 · 策略设置：读取真实配置，只提交变更项，保存前校验、保存后回读，离开时提示未保存 */
import { useEffect, useMemo, useState } from 'react'
import { addLeaveGuard } from '@/app/router'
import { DemoNote, ErrorBox, Field, Loaded, PageHead, Switch, Unavailable } from '@/components/biz/ui'
import { toast } from '@/components/ui/Island'
import { business, businessMode, emitBiz, errText, fieldErrors, fmtTime, useBiz, type S } from '@/lib/biz'

const PARTS = ['竞争', '成交条件', '回款', '交付速度', '预计时薪']
const PROVIDERS: S['ProviderEnum'][] = ['codex', 'local', 'openai', 'gemini']
const PROVIDER_NOTE: Record<string, string> = { codex: '设备定时任务，只能定时审核，不能即时生成', local: '本机模型', openai: 'OpenAI', gemini: 'Google Gemini' }
const split = (s: string) => s.split(/[,，\n]/).map((x) => x.trim()).filter(Boolean)

type Form = { scheduled: boolean; keywords: string; exclude: string; weights: number[]; notify: boolean; provider: S['ProviderEnum'] }
const toForm = (c: S['ConfigDTO']): Form => ({ scheduled: !!c.scheduled, keywords: c.keywords ?? '', exclude: c.exclude ?? '', weights: [...c.weights], notify: !!c.notify, provider: c.provider ?? 'codex' })

export default function SettingsView() {
  const [cfg, reload] = useBiz((signal) => business.settings.get(signal), [])
  const [prov, reloadProv] = useBiz((signal) => business.providers.get(signal), [])
  if (businessMode === 'unavailable') return <div className="page-in"><PageHead eyebrow="Settings" title="策略设置" sub="定时采集、关键词、评分权重、站内提醒与模型。" /><Unavailable what="策略设置" /></div>
  return (
    <div className="page-in">
      <PageHead eyebrow="Settings" title="策略设置" sub="只提交你改动的项目。权重影响之后发布的批次，已发布订单不会按新权重重算。" />
      <DemoNote />
      <Loaded load={cfg} onRetry={reload} what="策略设置" rows={6}>
        {(c) => <SettingsForm cfg={c} prov={prov.state === 'ready' ? prov.data : null} provErr={prov.state === 'error' ? prov.error : null} onProvRetry={reloadProv} onSaved={() => { reload(); reloadProv() }} />}
      </Loaded>
    </div>
  )
}

function SettingsForm({ cfg, prov, provErr, onProvRetry, onSaved }: { cfg: S['ConfigDTO']; prov: S['ModelState'] | null; provErr: string | null; onProvRetry: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Form>(() => toForm(cfg))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ferr, setFerr] = useState<Record<string, string>>({})
  useEffect(() => { setF(toForm(cfg)) }, [cfg])
  const base = useMemo(() => toForm(cfg), [cfg])

  const patch = useMemo(() => {
    const p: S['PatchedConfigDTORequest'] = {}
    if (f.scheduled !== base.scheduled) p.scheduled = f.scheduled
    if (f.keywords !== base.keywords) p.keywords = f.keywords
    if (f.exclude !== base.exclude) p.exclude = f.exclude
    if (f.weights.join() !== base.weights.join()) p.weights = f.weights
    if (f.notify !== base.notify) p.notify = f.notify
    if (f.provider !== base.provider) p.provider = f.provider
    return p
  }, [f, base])
  const dirty = Object.keys(patch).length > 0
  useEffect(() => addLeaveGuard(() => (dirty ? '策略设置有未保存的修改，离开后会丢失。确定离开？' : null)), [dirty])

  const sum = f.weights.reduce((a, b) => a + b, 0)
  const wErr = f.weights.length !== 5 ? '需要五项权重' : f.weights.some((w) => !Number.isInteger(w) || w < 0 || w > 100) ? '每项为 0 至 100 的整数' : sum !== 100 ? `合计需为 100，当前 ${sum}` : null
  const pErr = prov && prov.configured[f.provider] !== true ? '该模型尚未配置，不能选用' : null
  const kw = split(f.keywords), ex = split(f.exclude)

  async function save() {
    if (!dirty || busy || wErr || pErr) return
    setBusy(true); setErr(null); setFerr({})
    try {
      await business.settings.update(patch)
      toast('策略已保存，已重新读取最新配置')
      emitBiz('settings')
      onSaved() // 保存后回读
    } catch (e) { setErr(errText(e)); setFerr(fieldErrors(e)) } finally { setBusy(false) }
  }

  return (
    <div className="settings">
      {err && <ErrorBox error={`保存失败，修改已保留。${err}`} />}
      <section className="card glass">
        <div className="card-h"><h3>采集</h3><span>最近更新 {fmtTime(cfg.updated_at, true)}</span></div>
        <div className="set-row">
          <div><b>定时采集</b><p className="muted sm">由服务端按计划自动采集，采集结果仍需人工审核发布。这不是即时采集开关，手动采集请到采集中心。</p></div>
          <Switch checked={f.scheduled} label="定时采集" onChange={(v) => setF({ ...f, scheduled: v })} />
        </div>
        <div className="form">
          <Field label="包含关键词" error={ferr.keywords} hint={`任一命中即保留 · 已识别 ${kw.length} 个`} wide>
            <textarea className="field" rows={2} value={f.keywords} placeholder="用中英文逗号或换行分隔，留空表示不过滤" onChange={(e) => setF({ ...f, keywords: e.target.value })} />
          </Field>
          {kw.length > 0 && <div className="tokens wide">{kw.map((k, i) => <span key={i} className="tag">{k}</span>)}</div>}
          <Field label="排除词" error={ferr.exclude} hint={`排除优先于包含 · 已识别 ${ex.length} 个`} wide>
            <textarea className="field" rows={2} value={f.exclude} placeholder="用中英文逗号或换行分隔" onChange={(e) => setF({ ...f, exclude: e.target.value })} />
          </Field>
          {ex.length > 0 && <div className="tokens wide">{ex.map((k, i) => <span key={i} className="tag bad-tag">{k}</span>)}</div>}
        </div>
      </section>

      <section className="card glass">
        <div className="card-h"><h3>评分权重</h3><span className={wErr ? 'bad-t' : 'good-t'}>{wErr ?? '合计 100'}</span></div>
        <div className="weights">
          {PARTS.map((p, i) => (
            <div className="wrow" key={p}>
              <span className="wl">{p}</span>
              <input type="range" min={0} max={100} value={f.weights[i] ?? 0} aria-label={`${p} 权重`} onChange={(e) => { const w = [...f.weights]; w[i] = Number(e.target.value); setF({ ...f, weights: w }) }} />
              <input className="field num w-xs" type="number" min={0} max={100} step={1} value={f.weights[i] ?? 0} aria-label={`${p} 权重数值`} onChange={(e) => { const w = [...f.weights]; w[i] = Math.round(Number(e.target.value)); setF({ ...f, weights: w }) }} />
            </div>
          ))}
        </div>
        <div className="wbar" aria-hidden="true">{f.weights.map((w, i) => <i key={i} style={{ flex: Math.max(w, 0), background: `var(--c${i + 1})` }} />)}</div>
        <div className="row-gap"><span className="muted sm grow">默认 35 / 25 / 20 / 10 / 10，等于各分项原始上限。工作台详情中显示的是原始分项。</span>
          <button className="btn sm plain" type="button" onClick={() => setF({ ...f, weights: [35, 25, 20, 10, 10] })}>恢复默认</button></div>
        {ferr.weights && <div className="fe">{ferr.weights}</div>}
      </section>

      <section className="card glass">
        <div className="card-h"><h3>提醒与模型</h3></div>
        <div className="set-row">
          <div><b>站内提醒</b><p className="muted sm">采集完成、发布和客户跟进到期时写入通知中心。</p></div>
          <Switch checked={f.notify} label="站内提醒" onChange={(v) => setF({ ...f, notify: v })} />
        </div>
        <div className="fld wide">
          <span className="fl">审核草稿模型</span>
          {provErr && <ErrorBox error={`无法读取模型配置：${provErr}`} onRetry={onProvRetry} compact />}
          <div className="providers" role="radiogroup" aria-label="审核草稿模型">
            {PROVIDERS.map((p) => {
              const ok = prov ? prov.configured[p] === true : false
              return (
                <button key={p} type="button" role="radio" aria-checked={f.provider === p} className={'prov' + (f.provider === p ? ' on' : '')} disabled={!ok && f.provider !== p} onClick={() => setF({ ...f, provider: p })}>
                  <b>{p}</b><small>{PROVIDER_NOTE[p]}</small><span className={'badge ' + (ok ? 'good' : 'plain')}><i />{prov ? (ok ? '已配置' : '未配置') : '未知'}</span>
                </button>
              )
            })}
          </div>
          {(pErr || ferr.provider) && <span className="fe">{pErr || ferr.provider}</span>}
          <span className="fh">只能选择服务端已配置的模型。密钥在服务端配置，前端不保存任何模型密钥；“已配置”不代表一定能连通。</span>
        </div>
      </section>

      <div className="savebar sticky glass">
        <span className="muted sm grow">{dirty ? `${Object.keys(patch).length} 项待保存` : '没有未保存的修改'}</span>
        {dirty && <button className="btn sm plain" type="button" onClick={() => setF(base)}>撤销修改</button>}
        <button className="btn primary" type="button" disabled={!dirty || busy || !!wErr || !!pErr} onClick={save}>{busy ? '保存中…' : '保存设置'}</button>
      </div>
    </div>
  )
}
