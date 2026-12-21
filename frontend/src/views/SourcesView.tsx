/** 1 · 采集中心：平台状态与启停、手动采集与批次进度、各来源结果与失败原因、原单平台重试入口 */
import { useEffect, useRef, useState } from 'react'
import { navigate, num, setParams, useRoute } from '@/app/router'
import { DemoNote, Empty, ErrorBox, Loaded, PageHead, Pager, Switch, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { Seg } from '@/components/ui/Seg'
import { toast } from '@/components/ui/Island'
import { useRadar } from '@/hooks/useRadarStore'
import { business, businessMode, emitBiz, errText, fmtTime, MARKET_LABEL, parseRunErrors, parseRunSources, RUN_STATUS, useBiz, useBizChanged, type S } from '@/lib/biz'

const STEPS = ['queued', 'collecting', 'review', 'published'] as const
const DONE = ['review', 'published', 'failed']

export default function SourcesView() {
  const { params } = useRoute()
  const market = (params.get('market') || '') as '' | 'cn' | 'intl'
  const enabled = params.get('enabled') || ''
  const runPage = num(params, 'rp') ?? 1
  const tracking = num(params, 'track')

  const [src, reloadSrc] = useBiz((signal) => business.sources.list({ market: market || undefined, enabled: enabled === '' ? undefined : enabled === 'true' }, signal), [market, enabled])
  const [runs, reloadRuns] = useBiz((signal) => business.runs.list({ page: runPage, ordering: '-id' }, signal), [runPage])
  useBizChanged(['sources'], reloadSrc)
  useBizChanged(['runs'], reloadRuns)

  const [toggling, setToggling] = useState<number | null>(null)
  const [collecting, setCollecting] = useState(false)
  const [open, setOpen] = useState<number | null>(tracking ?? null)

  async function toggle(s: S['Source']) {
    setToggling(s.id)
    try {
      const r = await business.sources.update(s.id, { enabled: !s.enabled })
      toast(`${r.name} 已${r.enabled ? '启用' : '停用'}`)
      emitBiz('sources')
    } catch (e) { toast(errText(e), true) } finally { setToggling(null) }
  }

  async function collect() {
    if (collecting) return
    setCollecting(true)
    try {
      const run = await business.runs.collect()
      const existed = runs.state === 'ready' && runs.data.results.some((r) => r.id === run.id)
      toast(existed ? `已有采集任务 #${run.id} 在进行，继续跟踪` : `已受理采集任务 #${run.id}`)
      setParams({ track: run.id })
      setOpen(run.id)
      emitBiz('runs')
    } catch (e) {
      toast(errText(e), true)
    } finally { setCollecting(false) }
  }

  if (businessMode === 'unavailable') return (
    <div className="page-in">
      <PageHead eyebrow="Sources" title="采集中心" sub="平台启停、手动采集、批次进度与失败原因。" />
      <Unavailable what="采集中心"><DeskRetry /></Unavailable>
    </div>
  )

  return (
    <div className="page-in">
      <PageHead eyebrow="Sources" title="采集中心" sub="管理平台开关，手动发起采集并跟踪进度。采集结果进入候选审核，不会自动发布。"
        actions={<button className="btn primary" type="button" onClick={collect} disabled={collecting}><Icon name="play" />{collecting ? '提交中…' : '手动采集'}</button>} />
      <DemoNote>演示服务只模拟流程：每个启用平台复制一条示例候选，不访问真实平台。</DemoNote>
      {tracking != null && <RunTracker id={tracking} onClose={() => setParams({ track: null })} />}

      <section className="card glass">
        <div className="card-h">
          <h3>平台</h3>
          <div className="row-gap">
            <Seg<'' | 'cn' | 'intl'> label="市场" value={market} onChange={(v) => setParams({ market: v })} options={[{ value: '', label: '全部' }, { value: 'cn', label: '国内' }, { value: 'intl', label: '海外' }]} />
            <Seg<string> label="启用状态" value={enabled} onChange={(v) => setParams({ enabled: v })} options={[{ value: '', label: '全部' }, { value: 'true', label: '已启用' }, { value: 'false', label: '已停用' }]} />
          </div>
        </div>
        <Loaded load={src} onRetry={reloadSrc} what="平台列表" rows={3}>
          {(d) => d.results.length === 0 ? <Empty title="没有符合条件的平台">换个筛选试试。平台由后端配置，前端不能新增。</Empty> : (
            <div className="tbl" role="table" aria-label="平台">
              <div className="tr th" role="row"><span>平台</span><span>市场</span><span className="r">最近候选</span><span>最近检查</span><span>状态 / 错误</span><span className="r">启用</span></div>
              {d.results.map((s) => (
                <div className="tr" role="row" key={s.id}>
                  <span className="strong">{s.name}</span>
                  <span>{MARKET_LABEL[s.market] ?? s.market}</span>
                  <span className="r num">{s.count}</span>
                  <span className="muted">{fmtTime(s.last_check)}</span>
                  <span className={'clip' + (/失败|错误|超时|error|fail/i.test(s.detail) ? ' bad-t' : '')} title={s.detail}>{s.detail || '—'}</span>
                  <span className="r"><Switch checked={!!s.enabled} label={`${s.enabled ? '停用' : '启用'} ${s.name}`} disabled={toggling === s.id} onChange={() => toggle(s)} /></span>
                </div>
              ))}
            </div>
          )}
        </Loaded>
      </section>

      <section className="card glass">
        <div className="card-h"><h3>采集批次</h3><button className="btn sm plain" type="button" onClick={reloadRuns}><Icon name="refresh" />刷新</button></div>
        <Loaded load={runs} onRetry={reloadRuns} what="采集批次" rows={4}>
          {(d) => d.results.length === 0 ? <Empty title="还没有采集批次" action={<button className="btn sm primary" type="button" onClick={collect}>发起第一次采集</button>} /> : (
            <>
              <div className="runs">
                {d.results.map((r) => <RunRow key={r.id} run={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />)}
              </div>
              <Pager count={d.count} page={runPage} hasNext={!!d.next} onPage={(p) => setParams({ rp: p })} />
            </>
          )}
        </Loaded>
      </section>

      <section className="card glass">
        <div className="card-h"><h3>今日工作台 · 原单平台重试</h3><span className="muted sm">针对已发布批次中读取失败的平台</span></div>
        <DeskRetry />
      </section>
    </div>
  )
}

function StatusBadge({ status }: { status?: string }) {
  const m = RUN_STATUS[status || ''] ?? { label: status || '未知', tone: 'plain' }
  return <span className={`badge ${m.tone}`}><i />{m.label}</span>
}

function RunRow({ run, open, onToggle }: { run: S['Run']; open: boolean; onToggle: () => void }) {
  const srcs = parseRunSources(run.sources)
  const errs = parseRunErrors(run.errors)
  const total = srcs.reduce((n, s) => n + (s.count ?? 0), 0)
  return (
    <div className={'run' + (open ? ' open' : '')}>
      <button className="run-h" type="button" onClick={onToggle} aria-expanded={open}>
        <span className="num strong">#{run.id}</span>
        <StatusBadge status={run.status} />
        <span className="muted clip">{run.key}</span>
        <span className="muted">{srcs.length} 个来源 · {total} 条候选</span>
        {errs.length > 0 && <span className="badge bad"><i />{errs.length} 个错误</span>}
        <span className="muted grow-r">{run.finished_at ? `完成 ${fmtTime(run.finished_at)}` : `创建 ${fmtTime(run.created_at)}`}</span>
        <Icon name={open ? 'up' : 'down'} />
      </button>
      {open && (
        <div className="run-b">
          {srcs.length === 0 ? <div className="muted">没有来源结果{DONE.includes(run.status || '') ? '' : '，采集进行中'}</div> : (
            <ul className="src-list">{srcs.map((s) => <li key={s.name}><b>{s.name}</b><span className="num">{s.count ?? '—'} 条</span><span className="muted">{s.text}</span></li>)}</ul>
          )}
          {errs.length > 0 && <div className="errbox compact"><Icon name="alert" /><div className="grow">{errs.map((e, i) => <div key={i}>{e}</div>)}</div></div>}
          <div className="row-gap">
            {run.status === 'review' && <button className="btn sm primary" type="button" onClick={() => navigate('review', { run: run.id })}>去审核本批<Icon name="right" /></button>}
            {run.status === 'published' && <button className="btn sm" type="button" onClick={() => navigate('orders', { run: run.id })}>查看本批订单<Icon name="right" /></button>}
          </div>
        </div>
      )}
    </div>
  )
}

/** 跟踪刚提交的采集：轮询至 review / published / failed，离开页面即停止 */
function RunTracker({ id, onClose }: { id: number; onClose: () => void }) {
  const [run, setRun] = useState<S['Run'] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    const ac = new AbortController()
    let stopped = false
    const poll = async () => {
      try {
        const r = await business.runs.get(id, ac.signal)
        if (stopped) return
        setRun(r); setErr(null)
        if (DONE.includes(r.status || '')) { emitBiz('runs', 'sources', 'notifications'); return }
      } catch (e) {
        if (stopped) return
        setErr(errText(e))
        return // 读取失败不自动重试，等用户点击
      }
      timer.current = window.setTimeout(poll, 1500)
    }
    void poll()
    return () => { stopped = true; ac.abort(); clearTimeout(timer.current) }
  }, [id, tick])
  const status = run?.status || 'queued'
  const failed = status === 'failed'
  const idx = failed ? -1 : STEPS.indexOf(status as (typeof STEPS)[number])
  const errs = parseRunErrors(run?.errors)
  return (
    <section className="tracker glass rise" aria-live="polite">
      <div className="card-h"><h3>采集任务 #{id}</h3><button className="btn sm plain" type="button" onClick={onClose}>收起</button></div>
      {err && <ErrorBox error={err} onRetry={() => setTick((t) => t + 1)} compact />}
      <ol className="steps">
        {STEPS.map((s, i) => <li key={s} data-on={i <= idx} data-cur={i === idx && !DONE.includes(status)}><i />{RUN_STATUS[s].label}</li>)}
        {failed && <li data-bad="true"><i />失败</li>}
      </ol>
      {failed && <div className="errbox compact"><Icon name="alert" /><div className="grow">{errs.length ? errs.join('；') : '没有任何启用平台返回结果。请检查平台开关后重试。'}</div></div>}
      {status === 'review' && <div className="row-gap"><span className="muted">采集完成，候选等待人工审核。</span><button className="btn sm primary" type="button" onClick={() => navigate('review', { run: id })}>去审核<Icon name="right" /></button></div>}
      {status === 'published' && <div className="row-gap"><span className="muted">该批次已发布。</span><button className="btn sm" type="button" onClick={() => navigate('orders', { run: id })}>查看订单</button></div>}
    </section>
  )
}

/** 原工作台的单站重试（/desk/ 接口，正式环境已接通） */
function DeskRetry() {
  const s = useRadar()
  const list = s.summary?.sources ?? []
  if (!s.summary) return <div className="muted sm" style={{ padding: '8px 0' }}>{s.batchesLoaded && !s.batches.length ? '还没有已发布批次。' : '正在读取今日工作台批次…'}</div>
  return (
    <div className="tbl" role="table" aria-label="原单平台">
      <div className="tr th" role="row"><span>平台</span><span className="r">候选</span><span className="r">入选</span><span>状态</span><span /><span className="r">操作</span></div>
      {list.map((x) => {
        const busy = x.task === 'queued' || x.task === 'running'
        return (
          <div className="tr" role="row" key={x.site}>
            <span className="strong">{x.site}</span><span className="r num">{x.candidates}</span><span className="r num">{x.selected}</span>
            <span><span className={'badge ' + (busy ? 'warn' : x.ok ? 'good' : 'bad')}><i />{x.status}</span></span><span />
            <span className="r"><button className="btn sm" type="button" disabled={busy} onClick={() => s.retrySource(x.site)}><Icon name="refresh" />{busy ? '采集中' : '重试'}</button></span>
          </div>
        )
      })}
    </div>
  )
}
