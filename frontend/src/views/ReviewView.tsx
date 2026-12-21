/** 2 · 候选审核：按批次核对候选，手填或按需生成草稿，跨页勾选，一次确认发布本批精选。禁止自动发布。 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { addLeaveGuard, navigate, num, setParams, useRoute } from '@/app/router'
import { Confirm, DemoNote, Drawer, Empty, ErrorBox, Field, Loaded, PageHead, Pager, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/Island'
import { business, businessMode, emitBiz, errText, fmtTime, MARKET_LABEL, plainAmount, RadarError, RUN_STATUS, safeUrl, useBiz, useMedia, type S } from '@/lib/biz'
import { useSources } from '@/lib/refs'
import { useReviewDrafts } from './review/useReviewDrafts'
import { blankDraft, estimateRate, fromAnalysis, sameDraft, toApproval, toRef, validate, type CandRef, type Draft, type RunLocal } from './review/draft'

const MAX_ITEMS = 100

export default function ReviewView() {
  const { params } = useRoute()
  const runId = num(params, 'run')
  const [runs, reloadRuns] = useBiz((signal) => business.runs.list({ ordering: '-id' }, signal), [])

  // 未指定批次时，自动定位到最新的待复核批次
  useEffect(() => {
    if (runId == null && runs.state === 'ready') {
      const r = runs.data.results.find((x) => x.status === 'review')
      if (r) setParams({ run: r.id })
    }
  }, [runId, runs])

  if (businessMode === 'unavailable') return (
    <div className="page-in"><PageHead eyebrow="Review" title="候选审核" sub="核对来源、预算、竞争与回款证据，人工确认后发布本批精选。" /><Unavailable what="候选审核" /></div>
  )
  return (
    <div className="page-in">
      <PageHead eyebrow="Review" title="候选审核" sub="按批次核对来源、预算、竞争、回款证据与可投性。勾选可跨页保留，确认后一次性发布到内部订单库，不会联系客户。"
        actions={
          <Loaded load={runs} onRetry={reloadRuns} what="批次" rows={1}>
            {(d) => (
              <select className="field" aria-label="审核批次" value={runId ?? ''} onChange={(e) => setParams({ run: e.target.value || null, page: null, source: null, q: null }, true)}>
                <option value="">选择批次…</option>
                {d.results.map((r) => <option key={r.id} value={r.id}>#{r.id} · {RUN_STATUS[r.status || '']?.label ?? r.status} · {fmtTime(r.finished_at || r.created_at)}</option>)}
              </select>
            )}
          </Loaded>
        } />
      <DemoNote />
      {runId == null
        ? (runs.state === 'ready' && <Empty title="没有待复核的批次" action={<button className="btn sm primary" type="button" onClick={() => navigate('sources')}>去采集中心发起采集</button>}>采集完成后，批次会以「待复核」出现在这里。</Empty>)
        : <RunReview key={runId} runId={runId} onRunsChanged={reloadRuns} />}
    </div>
  )
}

function RunReview({ runId, onRunsChanged }: { runId: number; onRunsChanged: () => void }) {
  const { params } = useRoute()
  const page = num(params, 'page') ?? 1
  const source = num(params, 'source')
  const q = params.get('q') || ''
  const ordering = params.get('ord') || 'bids'
  const { dict: srcDict } = useSources()
  const narrow = useMedia('(max-width:1100px)')

  const [run, reloadRun] = useBiz((signal) => business.runs.get(runId, signal), [runId])
  const [cands, reloadCands] = useBiz((signal) => business.candidates.list({ run: runId, source, search: q || undefined, ordering, page }, signal), [runId, source, q, ordering, page])
  const [prov] = useBiz((signal) => business.providers.get(signal), [])

  const sync=useReviewDrafts(runId)
  const { local, setLocal, revision }=sync
  const [activeId, setActiveId] = useState<number | null>(null)
  const [buffer, setBuffer] = useState<Draft | null>(null)
  const [checkOpen, setCheckOpen] = useState(false)
  const [search, setSearch] = useState(q)
  useEffect(() => { const t = setTimeout(() => { if (search !== q) setParams({ q: search, page: null }) }, 300); return () => clearTimeout(t) }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const active = activeId != null ? local.cands[activeId] ?? (cands.state === 'ready' || cands.state === 'loading' ? cands.data?.results.find((c) => c.id === activeId) : undefined) : undefined
  const activeRef = active ? ('created_at' in active ? toRef(active as S['Candidate']) : (active as CandRef)) : undefined
  const saved = activeId != null ? local.drafts[activeId] : undefined
  const dirty = !!buffer && !sameDraft(buffer, saved)

  // 有未保存的草稿编辑时，离开页面或切换候选前提示
  useEffect(() => addLeaveGuard(() => (dirty ? '当前候选的草稿有未保存的修改，离开后会丢失。确定离开？' : null)), [dirty])

  const reviewable = sync.ready && run.state === 'ready' && run.data.status === 'review'
  const srcName = (id: number) => srcDict?.byId.get(id)?.name ?? `来源 #${id}`
  const srcMarket = (id: number) => srcDict?.byId.get(id)?.market

  const openCand = useCallback((c: S['Candidate'] | CandRef) => {
    if (dirty && !confirm('当前草稿有未保存的修改，切换后会丢失。继续？')) return
    const ref = 'created_at' in c ? toRef(c as S['Candidate']) : (c as CandRef)
    setLocal((l) => ({ ...l, cands: { ...l.cands, [ref.id]: l.cands[ref.id] ?? ref } }))
    setActiveId(ref.id)
    setBuffer(local.drafts[ref.id] ?? blankDraft(ref, srcDict?.byId.get(ref.source)?.market))
  }, [dirty, local.drafts, srcDict])

  function toggleSel(c: S['Candidate']) {
    if (local.sel.length>=MAX_ITEMS && !local.sel.includes(c.id)) {toast('每批最多勾选 100 条',true);return}
    setLocal((l) => {
      const has = l.sel.includes(c.id)
      return { ...l, sel: has ? l.sel.filter((x) => x !== c.id) : [...l.sel, c.id], cands: { ...l.cands, [c.id]: l.cands[c.id] ?? toRef(c) } }
    })
  }
  function saveDraft() {
    if (!buffer || activeId == null) return
    setLocal((l) => ({ ...l, drafts: { ...l.drafts, [activeId]: { ...buffer, savedAt: new Date().toISOString() } } }))
    setBuffer((b) => (b ? { ...b, savedAt: new Date().toISOString() } : b))
    if (businessMode==='demo') toast('草稿已保存在本浏览器')
  }
  function discardDraft() {
    if (activeId == null || !activeRef) return
    if (!confirm('删除这条候选的草稿？')) return
    setLocal((l) => { const d = { ...l.drafts }; delete d[activeId]; return { ...l, drafts: d } })
    setBuffer(blankDraft(activeRef, srcMarket(activeRef.source)))
  }
  function clearAllLocal() {
    if (!confirm('清除本批所有勾选和草稿？此操作不可恢复。')) return
    setLocal({ sel: [], drafts: {}, cands: {} }); setBuffer(null); setActiveId(null)
  }

  const statusOf = (id: number): { label: string; tone: string } => {
    const d = local.drafts[id]
    if (!d) return { label: '未填写', tone: 'plain' }
    const e = validate(d, local.cands[id])
    return Object.keys(e).length ? { label: `${Object.keys(e).length} 处待补`, tone: 'warn' } : { label: d.origin === 'model' ? '草稿已核对' : '已填写', tone: 'good' }
  }

  const draftCount = Object.keys(local.drafts).length
  const [all] = useBiz(signal => business.candidates.list({run:runId},signal), [runId], !!q || source!=null)
  const counter = q || source!=null ? all : cands
  const total = counter.state === 'ready' ? counter.data.count : undefined
  const isEmptyRun = cands.state === 'ready' && cands.data.count === 0 && !q && source == null

  return (
    <>
      <Loaded load={run} onRetry={reloadRun} what="批次" rows={1}>
        {(r) => (
          <div className={'banner ' + (r.status === 'review' ? 'info' : r.status === 'published' ? 'good' : 'warn')} role="status">
            <Icon name={r.status === 'review' ? 'review' : 'warn'} size={17} />
            <div>
              <b>批次 #{r.id} · {RUN_STATUS[r.status || '']?.label ?? r.status}</b>　
              {r.status === 'review' ? '可以审核并发布。发布只写入内部订单库，不会向客户发送任何内容。' : r.status === 'published' ? '该批次已发布，不能再补选或重复发布。' : '只有「待复核」的批次可以发布。'}
            </div>
            {r.status === 'published' && <button className="btn sm" type="button" onClick={() => navigate('orders', { run: r.id })}>查看本批订单</button>}
          </div>
        )}
      </Loaded>
      {!sync.ready && !sync.error && <div className="banner info">正在读取审核草稿…</div>}
      {sync.error && <div className="banner bad" role="alert"><div>{sync.error}　当前编辑尚未同步，请保留本页。</div>
        {!sync.conflict && <button className="btn sm" onClick={sync.retry}>重试</button>}
        {sync.ready && <button className="btn sm" onClick={()=>{if(confirm('放弃本页修改并加载服务器最新版本？')){setActiveId(null);setBuffer(null);sync.reset()}}}>重新读取</button>}
      </div>}
      {reviewable && (draftCount>0 || local.sel.length>0 || sync.pending) && <div className="banner info"><Icon name="bookmark" size={17} /><div>{draftCount} 条草稿 · {local.sel.length} 条勾选 · {businessMode==='demo'?'仅保存在本浏览器':sync.error?'尚未同步':sync.pending?'正在同步…':'已同步至服务器'}</div><button className="btn sm" type="button" onClick={clearAllLocal}>全部清除</button></div>}
      {isEmptyRun && (
        <div className="banner bad" role="alert"><Icon name="alert" size={17} /><div><b>空批次</b>　本批没有任何候选。若确认发布，本批将以 0 单结束，之后无法补选。</div></div>
      )}
      {prov.state === 'ready' && <ProviderNote state={prov.data} />}

      <div className="review">
        <section className="card glass review-list">
          <div className="card-h wrap">
            <div className="search grow">
              <Icon name="search" size={14} sw={1.7} />
              <input className="field" type="search" placeholder="搜索标题或需求" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="搜索候选" />
            </div>
            <select className="field" aria-label="来源" value={source ?? ''} onChange={(e) => setParams({ source: e.target.value || null, page: null })}>
              <option value="">全部来源</option>
              {srcDict?.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className="field" aria-label="排序" value={ordering} onChange={(e) => setParams({ ord: e.target.value, page: null })}>
              <option value="bids">投标最少</option><option value="-id">最新</option><option value="id">最早</option>
            </select>
          </div>
          <Loaded load={cands} onRetry={reloadCands} what="候选" rows={4}>
            {(d) => d.results.length === 0 ? <Empty title={q || source != null ? '没有符合条件的候选' : '本批没有候选'}>{q || source != null ? '换个筛选试试；已勾选的候选不受影响。' : '可以确认以 0 单结束本批，或回到采集中心重新采集。'}</Empty> : (
              <>
                <div className="cands" role="list">
                  {d.results.map((c) => {
                    const st = statusOf(c.id)
                    const link = safeUrl(c.url)
                    return (
                      <div key={c.id} role="listitem" className={'cand' + (activeId === c.id ? ' on' : '')} onClick={() => {if(sync.ready) openCand(c)}}>
                        <label className="c-check" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" className="cb" checked={local.sel.includes(c.id)} disabled={!reviewable} onChange={() => toggleSel(c)} aria-label={`勾选 ${c.title}`} />
                        </label>
                        <div className="grow min0">
                          <div className="cand-t">{c.title}</div>
                          <div className="cand-m">
                            <span>{srcName(c.source)}</span><span>·</span><span>{MARKET_LABEL[srcMarket(c.source) ?? ''] ?? '—'}</span>
                            <span>·</span><span>预算 {c.budget || '未注明'}</span>
                            <span>·</span><span className={c.bids == null ? 'muted' : c.bids <= 10 ? 'good-t' : ''}>投标 {c.bids == null ? '未知' : c.bids}</span>
                            <span>·</span><span>发布 {c.posted || '—'}</span>
                          </div>
                          <p className="cand-b">{c.brief}</p>
                        </div>
                        <div className="cand-r">
                          <span className={`badge ${st.tone}`}><i />{st.label}</span>
                          {link ? <a className="btn sm plain" href={link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>原文<Icon name="ext" /></a> : <span className="badge bad">链接无效</span>}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <Pager count={d.count} page={page} hasNext={!!d.next} onPage={(p) => setParams({ page: p })} />
              </>
            )}
          </Loaded>
        </section>

        {!narrow && <div className="review-ed-desk">
          {activeRef && buffer
            ? <DraftEditor cand={activeRef} srcName={srcName(activeRef.source)} draft={buffer} onChange={setBuffer} dirty={dirty} hasSaved={!!saved} readOnly={!reviewable}
                prov={prov.state === 'ready' ? prov.data : null} onSave={saveDraft} onDiscard={discardDraft} />
            : <div className="card glass ed-empty"><Icon name="review" size={26} /><p>选择左侧候选，核对原文后手填报价草稿，或在模型可用时按需生成。</p></div>}
        </div>}
      </div>

      {/* 手机：编辑器在底部弹层 */}
      {narrow && (
        <Drawer open={!!(activeRef && buffer)} onClose={() => { if (dirty && !confirm('草稿有未保存的修改，关闭后会丢失。继续？')) return; setActiveId(null); setBuffer(null) }} title={activeRef?.title ?? ''}>
          {activeRef && buffer && <DraftEditor cand={activeRef} srcName={srcName(activeRef.source)} draft={buffer} onChange={setBuffer} dirty={dirty} hasSaved={!!saved} readOnly={!reviewable}
            prov={prov.state === 'ready' ? prov.data : null} onSave={saveDraft} onDiscard={discardDraft} bare />}
        </Drawer>
      )}

      {reviewable && (
        <div className="selbar glass" role="region" aria-label="发布">
          <span>已选 <b className="num">{local.sel.length}</b> 条{total != null && <> · 未选 <b className="num">{Math.max(0, total - local.sel.length)}</b></>} · 草稿 <b className="num">{draftCount}</b></span>
          {local.sel.length > 0 && <button className="btn sm plain" type="button" onClick={() => setLocal((l) => ({ ...l, sel: [] }))}>撤销全部勾选</button>}
          <button className="btn sm primary" type="button" disabled={sync.pending || !!sync.error || total==null} onClick={() => { if (dirty && !confirm('当前草稿有未保存修改，发布检查将使用已保存版本。继续？')) return; setCheckOpen(true) }}>发布前检查</button>
        </div>
      )}

      {checkOpen && <PublishCheck revision={revision} runId={runId} local={local} total={total} srcName={srcName} onClose={() => setCheckOpen(false)}
        onEdit={(id) => { setCheckOpen(false); const c = local.cands[id]; if (c) openCand(c) }}
        onPublished={() => { sync.finish(); setBuffer(null); setActiveId(null); reloadRun(); reloadCands(); onRunsChanged(); emitBiz('runs', 'orders', 'quotes', 'sources', 'notifications') }} />}
    </>
  )
}

function ProviderNote({ state }: { state: S['ModelState'] }) {
  const p = state.provider
  const instant = p !== 'codex' && state.configured[p] === true
  return (
    <div className={'banner ' + (instant ? 'info' : 'warn')}>
      <Icon name={instant ? 'bolt' : 'clock'} size={17} />
      <div>{instant
        ? <>当前模型 <b>{p}</b> 可即时生成草稿。只有你点击「生成草稿」时才会调用，生成结果需人工核对后再保存。</>
        : p === 'codex'
          ? <>当前模型 <b>codex</b> 为设备定时任务，不能即时生成草稿，可直接手填；如需即时草稿，请到策略设置切换到已配置的模型。</>
          : <>当前模型 <b>{p}</b> 尚未配置，不能生成草稿，请手填。</>}</div>
      {!instant && <button className="btn sm" type="button" onClick={() => navigate('settings')}>策略设置</button>}
    </div>
  )
}

function DraftEditor({ cand, srcName, draft, onChange, dirty, hasSaved, readOnly, prov, onSave, onDiscard, bare }: {
  cand: CandRef; srcName: string; draft: Draft; onChange: (d: Draft) => void; dirty: boolean; hasSaved: boolean; readOnly: boolean
  prov: S['ModelState'] | null; onSave: () => void; onDiscard: () => void; bare?: boolean
}) {
  const errs = useMemo(() => validate(draft, cand), [draft, cand])
  const [suggest, setSuggest] = useState<Draft | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [genErr, setGenErr] = useState<string | null>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => onChange({ ...draft, [k]: v })
  const rate = estimateRate(draft)
  const instant = !!prov && prov.provider !== 'codex' && prov.configured[prov.provider] === true
  const link = safeUrl(cand.url)
  const want = draft.currency && draft.price ? `${draft.currency} ${plainAmount(draft.price)}` : ''

  useEffect(() => { setSuggest(null); setGenErr(null) }, [cand.id])

  async function generate() {
    setBusy(true); setGenErr(null)
    try { setSuggest(fromAnalysis(await business.candidates.analyze(cand.id), cand)) } catch (e) { setGenErr(errText(e)) } finally { setBusy(false); setAsking(false) }
  }
  function adopt() {
    if (!suggest) return
    if ((dirty || hasSaved) && !confirm('采用模型草稿会覆盖当前已填写的内容。继续？')) return
    onChange({ ...suggest }); setSuggest(null)
  }

  const F = (k: keyof Draft) => errs[k as string]
  const body = (
    <div className={'ed' + (bare ? ' bare' : '')}>
      {!bare && <div className="ed-h"><div className="grow min0"><div className="ed-t">{cand.title}</div><div className="muted sm">{srcName} · 预算 {cand.budget || '未注明'} · 投标 {cand.bids == null ? '未知' : cand.bids} · 发布 {cand.posted || '—'}</div></div>
        {link && <a className="btn sm" href={link} target="_blank" rel="noopener noreferrer">原文<Icon name="ext" /></a>}</div>}
      {bare && link && <div className="row-gap"><a className="btn sm" href={link} target="_blank" rel="noopener noreferrer">打开原文核对<Icon name="ext" /></a></div>}
      {cand.brief && <details className="muted sm" style={{marginBlock:12,overflowWrap:'anywhere'}}>
        <summary style={{cursor:'pointer'}}>查看采集到的需求</summary>
        <p style={{whiteSpace:'pre-wrap',lineHeight:1.7}}>{cand.brief}</p>
      </details>}
      <div className="row-gap ed-tools">
        <button className="btn sm" type="button" disabled={readOnly || !instant || busy} onClick={() => setAsking(true)} title={instant ? '' : '当前模型不支持即时生成'}><Icon name="bolt" />{busy ? '生成中…' : '生成草稿'}</button>
        {hasSaved && <button className="btn sm plain" type="button" disabled={readOnly} onClick={onDiscard}>删除草稿</button>}
        <span className="grow" />
        {dirty ? <span className="badge warn"><i />未保存</span> : hasSaved ? <span className="badge good"><i />已保存</span> : null}
      </div>
      {genErr && <ErrorBox error={`生成失败，已填写内容保持不变。${genErr}`} compact />}
      {suggest && (
        <div className="suggest">
          <div className="sec-h"><h3>模型草稿（未采用）</h3><span className="aside">请对照原文核对</span></div>
          <dl className="kv">
            <dt>名称</dt><dd>{suggest.name}</dd><dt>报价</dt><dd>{suggest.currency} {suggest.price} · {suggest.hours} 小时</dd>
            <dt>折算</dt><dd>×{suggest.fx} · 成本 ¥{suggest.cost}</dd><dt>风险</dt><dd>{suggest.risk}</dd>
            <dt>证据</dt><dd>{suggest.proof || '无'}{suggest.quick ? ' · 快款' : ''}{suggest.funded ? ' · 已注资' : ''}</dd>
          </dl>
          <p className="msg-pre">{suggest.message}</p>
          <div className="row-gap"><button className="btn sm primary" type="button" onClick={adopt}>采用并继续编辑</button><button className="btn sm plain" type="button" onClick={() => setSuggest(null)}>放弃</button></div>
        </div>
      )}
      <fieldset className="form" disabled={readOnly}>
        <Field label="项目名称" error={F('name')} wide><input className="field" value={draft.name} maxLength={240} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="币种" error={F('currency')}><input className="field mono" value={draft.currency} maxLength={3} placeholder="CNY" onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
        <Field label="报价（原币）" error={F('price')}><input className="field num" inputMode="decimal" value={draft.price} placeholder="350.00" onChange={(e) => set('price', e.target.value)} /></Field>
        <Field label="汇率（1 原币 = ? 元）" error={F('fx')}><input className="field num" inputMode="decimal" value={draft.fx} onChange={(e) => set('fx', e.target.value)} /></Field>
        <Field label="工时（小时）" error={F('hours')}><input className="field num" inputMode="decimal" value={draft.hours} onChange={(e) => set('hours', e.target.value)} /></Field>
        <Field label="额外成本（¥）" error={F('cost')}><input className="field num" inputMode="decimal" value={draft.cost} onChange={(e) => set('cost', e.target.value)} /></Field>
        <Field label="投标数" error={F('bids')} hint="未知请留空，0 表示确实无人投标"><input className="field num" inputMode="numeric" value={draft.bids} placeholder="未知" onChange={(e) => set('bids', e.target.value)} /></Field>
        <Field label="需求清晰度" error={F('clarity')}>
          <select className="field" value={draft.clarity} onChange={(e) => set('clarity', Number(e.target.value) as Draft['clarity'])}>{[0, 5, 10, 15].map((v) => <option key={v} value={v}>{v}</option>)}</select>
        </Field>
        <Field label="买家预算（原文）"><input className="field" value={draft.budget} onChange={(e) => set('budget', e.target.value)} /></Field>
        <div className="fld wide checks">
          <span className="fl">证据与可投性</span>
          <label><input type="checkbox" className="cb" checked={draft.open} onChange={(e) => set('open', e.target.checked)} />审核时可投</label>
          <label><input type="checkbox" className="cb" checked={draft.repeat} onChange={(e) => set('repeat', e.target.checked)} />回头客</label>
          <label><input type="checkbox" className="cb" checked={draft.funded} onChange={(e) => set('funded', e.target.checked)} />已注资</label>
          <label><input type="checkbox" className="cb" checked={draft.quick} onChange={(e) => set('quick', e.target.checked)} />快款</label>
        </div>
        <Field label="付款证据" error={F('proof')} hint="原文中能证明已注资或快速付款的内容；没有就留空并取消勾选" wide><textarea className="field" rows={2} value={draft.proof} onChange={(e) => set('proof', e.target.value)} /></Field>
        <Field label="风险" error={F('risk')} wide><textarea className="field" rows={2} value={draft.risk} onChange={(e) => set('risk', e.target.value)} /></Field>
        <Field label="客户语言话术" error={F('message')} wide hint={want ? <>需包含「{want}」。不要写不存在的履历、托管、已付款或交付承诺。 <button type="button" className="linkbtn" onClick={() => set('message', draft.message ? `${draft.message.trimEnd()} ${want}` : want)}>插入报价</button></> : '先填写币种和报价'}>
          <textarea className="field" rows={5} maxLength={6000} value={draft.message} onChange={(e) => set('message', e.target.value)} />
        </Field>
      </fieldset>
      <div className="ed-foot">
        <div className="est"><span className="muted sm">预计时薪（扣 15% 费用估算）</span><b className="num">{rate == null ? '—' : `¥${rate}/时`}</b></div>
        <span className="grow" />
        <button className="btn sm" type="button" disabled={readOnly || !dirty} onClick={() => onChange(blankDraft(cand))}>重置</button>
        <button className="btn primary" type="button" disabled={readOnly || !dirty} onClick={onSave}>保存草稿</button>
      </div>
      {Object.keys(errs).length > 0 && <div className="muted sm">还有 {Object.keys(errs).length} 处需要补充，可以先保存草稿。</div>}

      <Confirm open={asking} title="生成审核草稿" confirmText="确认生成" busy={busy} onCancel={() => setAsking(false)} onConfirm={generate}>
        <p>将调用 <b>{prov?.provider}</b> 为「{cand.title}」生成草稿。服务端可能向该模型发送标题、预算和需求前 4000 字，可能产生模型费用。</p>
        <p>生成结果只作为建议显示，需要你核对原文后手动采用；取消或失败不会创建订单，也不会覆盖已填写内容。</p>
      </Confirm>
    </div>
  )
  return bare ? body : <section className="card glass">{body}</section>
}

function PublishCheck({ revision, runId, local, total, srcName, onClose, onEdit, onPublished }: {
  revision?: number; runId: number; local: RunLocal; total?: number; srcName: (id: number) => string
  onClose: () => void; onEdit: (id: number) => void; onPublished: () => void
}) {
  const [run, setRun] = useState<S['Run'] | null>(null)
  const [runErr, setRunErr] = useState<string | null>(null)
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverErr, setServerErr] = useState<{ general: string; items: Record<number, string> } | null>(null)
  const [uncertain, setUncertain] = useState(false)
  const [done, setDone] = useState<S['Run'] | null>(null)

  const recheck = useCallback(async () => {
    setRunErr(null)
    try { setRun(await business.runs.get(runId)) } catch (e) { setRunErr(errText(e)) }
  }, [runId])
  useEffect(() => { void recheck() }, [recheck])

  const items = local.sel.map((id) => {
    const c = local.cands[id]
    const d = local.drafts[id]
    const errs = !c ? { url: '缺少候选原始信息，请回到列表重新勾选' } : !d ? { draft: '还没有草稿' } : validate(d, c)
    return { id, c, d, errs }
  })
  const dupUrls = new Set<string>()
  const seen = new Set<string>()
  for (const it of items) if (it.c) { if (seen.has(it.c.url)) dupUrls.add(it.c.url); seen.add(it.c.url) }
  const bad = items.filter((x) => Object.keys(x.errs).length || (x.c && dupUrls.has(x.c.url)))
  const zero = items.length === 0
  const stale = run && run.status !== 'review'
  const canSubmit = !!run && !stale && !bad.length && items.length <= MAX_ITEMS && (!zero || ack) && !busy && !done

  async function submit() {
    if (!canSubmit) return
    setBusy(true); setServerErr(null); setUncertain(false)
    try {
      const fresh = await business.runs.get(runId) // 提交前重读，防止另一端已发布
      setRun(fresh)
      if (fresh.status !== 'review') { setBusy(false); return }
      const body = { revision, items: items.map((x) => toApproval(x.d!, x.c!)) }
      const r = await business.runs.publish(runId, body)
      setDone(r)
      toast(zero ? `批次 #${runId} 已以 0 单结束` : `已发布 ${items.length} 条精选`)
      onPublished()
    } catch (e) {
      if (e instanceof RadarError) {
        const p = e.payload as { items?: unknown[]; detail?: string } | undefined
        const per: Record<number, string> = {}
        if (p && Array.isArray(p.items)) p.items.forEach((x, i) => { if (x && typeof x === 'object' && Object.keys(x).length) per[items[i]?.id] = errText(new RadarError(400, x)).replace(/^提交内容未通过校验（400）：/, '') })
        setServerErr({ general: errText(e), items: per })
      } else {
        // 网络中断或超时：结果未知，先查批次状态，不自动重试
        setUncertain(true)
      }
    } finally { setBusy(false) }
  }

  return (
    <Drawer open onClose={() => { if (!busy) onClose() }} wide title={<div><b>发布前检查 · 批次 #{runId}</b><div className="muted sm">已选 {items.length} 条{total != null ? ` · 未选 ${Math.max(0, total - items.length)} 条` : ''} · 单批最多 {MAX_ITEMS} 条，一次性提交</div></div>}
      footer={done ? (
        <div className="row-gap"><span className="good-t">✓ 已发布，候选已写入内部订单库。</span><span className="grow" />
          <button className="btn" type="button" onClick={onClose}>关闭</button>
          <button className="btn primary" type="button" onClick={() => navigate('orders', { run: runId })}>查看本批订单</button></div>
      ) : (
        <div className="row-gap">
          {zero && <label className="ack"><input type="checkbox" className="cb" checked={ack} onChange={(e) => setAck(e.target.checked)} />我确认本批以 0 单结束</label>}
          <span className="grow" />
          <button className="btn" type="button" onClick={onClose} disabled={busy}>返回修改</button>
          <button className={'btn ' + (zero ? 'danger' : 'primary')} type="button" disabled={!canSubmit} onClick={submit}>{busy ? '提交中…' : zero ? '以 0 单结束本批' : `确认发布 ${items.length} 条`}</button>
        </div>
      )}>
      {runErr && <ErrorBox error={`无法确认批次状态：${runErr}`} onRetry={recheck} />}
      {stale && !done && <div className="banner warn"><Icon name="warn" size={17} /><div><b>批次已变更</b>　当前状态为「{RUN_STATUS[run!.status || '']?.label ?? run!.status}」，可能已在另一端发布，提交已停用。</div><button className="btn sm" type="button" onClick={() => navigate('orders', { run: runId })}>查看结果</button></div>}
      {uncertain && <div className="banner warn" role="alert"><Icon name="warn" size={17} /><div><b>结果待核实</b>　网络中断或超时，无法确定是否已发布。请先查询批次状态，确认仍为待复核后再决定是否重新提交。</div><button className="btn sm" type="button" onClick={recheck}>查询批次状态</button></div>}
      {serverErr && <ErrorBox error={`发布未成功，草稿已保留。${serverErr.general}`} />}
      {zero && <div className="banner bad" role="alert"><Icon name="alert" size={17} /><div><b>本批将以 0 单结束，之后无法补选。</b>　没有勾选任何候选。如需发布，请先勾选并填写草稿。</div></div>}
      {items.length > MAX_ITEMS && <div className="banner bad"><Icon name="alert" size={17} /><div>已选 {items.length} 条，超过单批上限 {MAX_ITEMS} 条，请减少勾选。</div></div>}
      {bad.length > 0 && <div className="banner warn"><Icon name="warn" size={17} /><div>{bad.length} 条存在问题，修正后才能提交。</div></div>}
      <ol className="checklist">
        {items.map((x, i) => {
          const errs = { ...x.errs, ...(x.c && dupUrls.has(x.c.url) ? { dup: '与其他勾选项原始链接重复' } : {}), ...(serverErr?.items[x.id] ? { server: serverErr.items[x.id] } : {}) }
          const ok = !Object.keys(errs).length
          const rate = x.d ? estimateRate(x.d) : null
          return (
            <li key={x.id} className={ok ? '' : 'bad'}>
              <div className="ck-h">
                <span className="num muted">{i + 1}</span>
                <b className="grow min0">{x.d?.name || x.c?.title || `候选 #${x.id}`}</b>
                <span className={'badge ' + (ok ? 'good' : 'warn')}><i />{ok ? '可提交' : '需修正'}</span>
                <button className="btn sm plain" type="button" onClick={() => onEdit(x.id)} disabled={busy || !!done}><Icon name="edit" />编辑</button>
              </div>
              {x.c && <div className="ck-l clip"><span className="muted">{srcName(x.c.source)} · </span><a href={safeUrl(x.c.url) ?? undefined} target="_blank" rel="noopener noreferrer">{x.c.url}</a></div>}
              {x.d && (
                <dl className="kv ck-kv">
                  <dt>报价</dt><dd className="num">{x.d.currency} {x.d.price} · ×{x.d.fx} · {x.d.hours} 小时 · 成本 ¥{x.d.cost}</dd>
                  <dt>估算</dt><dd className="num">{rate == null ? '—' : `¥${rate}/时（估算）`}</dd>
                  <dt>投标</dt><dd>{x.d.bids === '' ? '未知' : x.d.bids}</dd>
                  <dt>证据</dt><dd>{x.d.proof || '无'}{x.d.funded ? ' · 已注资' : ''}{x.d.quick ? ' · 快款' : ''}{x.d.open ? ' · 可投' : ' · 可投性待确认'}</dd>
                  <dt>风险</dt><dd>{x.d.risk || '—'}</dd>
                  <dt>话术</dt><dd className="msg-pre">{x.d.message || '—'}</dd>
                </dl>
              )}
              {!ok && <ul className="ck-errs">{Object.values(errs).map((e, j) => <li key={j}>{e}</li>)}</ul>}
            </li>
          )
        })}
      </ol>
    </Drawer>
  )
}
