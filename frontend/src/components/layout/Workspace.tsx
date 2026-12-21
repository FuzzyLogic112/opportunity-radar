import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Funnel } from '@/components/charts/Funnel'
import { PlatformBars } from '@/components/charts/PlatformBars'
import { Scatter } from '@/components/charts/Scatter'
import { FollowUpTabDraftsGuard } from '@/components/inspector/guard'
import { Inspector } from '@/components/inspector/Inspector'
import { BulkBar } from '@/components/orders/BulkBar'
import { OrderList } from '@/components/orders/OrderList'
import { Pagination } from '@/components/orders/Pagination'
import { Toolbar } from '@/components/orders/Toolbar'
import { Icon } from '@/components/ui/Icon'
import { fmtStamp, market } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'
import { navigate } from '@/app/router'
import type { OrderPoint, OrderQuery } from '@/types/models'
import { Hero } from './Hero'
import { Kpis } from './Kpis'

const typing = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) }
const narrow = () => matchMedia('(max-width:1100px)').matches

/** 判断图表上的点是否符合当前筛选（搜索词除外，由服务端处理） */
function matches(p: OrderPoint, q: OrderQuery) {
  return (!q.market || market(p) === q.market) && (!q.site || p.site === q.site) && (!q.status || p.status === q.status) && (!q.low || p.low) && (!q.fast || p.fast)
}

export function Workspace({ active, onSources, onPalette }: { active: boolean; onSources: () => void; onPalette: () => void }) {
  const s = useRadar()
  const [sheet, setSheet] = useState(false)
  const [insights, setInsights] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const work = useRef<HTMLElement>(null)
  const sources = false
  const palette = false
  void onPalette

  const open = useCallback((id: number) => { void s.select(id); if (narrow()) setSheet(true) }, [s])
  const move = useCallback((d: 1 | -1) => {
    const rows = s.page?.results ?? []
    if (!rows.length) return
    const i = rows.findIndex((r) => r.id === s.activeId)
    const n = rows[Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + d))]
    void s.select(n.id)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.tbody [data-id="${n.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }, [s])

  const visible = useMemo(() => {
    const pts = s.summary?.points
    if (!pts) return null
    return new Set(pts.filter((p) => matches(p, s.query)).map((p) => p.id))
  }, [s.summary, s.query])

  // 光标聚光灯
  useEffect(() => {
    const f = (e: PointerEvent) => {
      const c = (e.target as HTMLElement).closest?.('.spot') as HTMLElement | null
      if (!c) return
      const r = c.getBoundingClientRect()
      c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    document.addEventListener('pointermove', f, { passive: true })
    return () => document.removeEventListener('pointermove', f)
  }, [])

  // 全局快捷键
  useEffect(() => {
    if (!active) return
    const f = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (s.activeId != null) window.dispatchEvent(new Event('radar:save-request')); window.dispatchEvent(new Event('radar:save')); return }
      if (palette || sources || document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') { if (sheet) { setSheet(false); return } if (typing(e.target)) (e.target as HTMLElement).blur(); else if (s.selected.size) s.setSelected(new Set()); return }
      if (typing(e.target) || e.altKey || mod) return
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); search.current?.select() }
      else if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); move(1) }
      else if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
      else if (e.key === 'c' || e.key === 'C') { if (s.activeOrder) { e.preventDefault(); window.dispatchEvent(new Event('radar:copy')) } }
      else if (e.key === 'o' || e.key === 'O') { if (s.activeOrder) window.open(s.activeOrder.url, '_blank', 'noopener,noreferrer') }
      else if (e.key === 'x' || e.key === 'X') { if (s.activeId != null) s.toggleSelect(s.activeId) }
      else if (e.key === 'ArrowRight' && s.page && s.query.page! < Math.ceil(s.page.count / s.page.pageSize)) s.setQuery({ page: s.query.page! + 1 }, true)
      else if (e.key === 'ArrowLeft' && s.query.page! > 1) s.setQuery({ page: s.query.page! - 1 }, true)
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [s, move, palette, sources, sheet, active])

  useEffect(() => { document.body.classList.toggle('open', sheet && active) }, [sheet, active])
  useEffect(() => { document.body.classList.toggle('show-ins', insights && active) }, [insights, active])
  useEffect(() => { if (!active) setSheet(false) }, [active])

  // 外部入口（命令面板、通知、业务订单详情）打开某一单
  useEffect(() => {
    const f = (e: Event) => { const id = (e as CustomEvent<number>).detail; void s.select(id); if (narrow()) setSheet(true) }
    addEventListener('desk:open', f)
    return () => removeEventListener('desk:open', f)
  }, [s])

  const m = s.summary
  const firstUse = s.batchesLoaded && s.batches.length === 0
  return (
    <div className="desk" hidden={!active}>
      <FollowUpTabDraftsGuard />
      {s.newBatch && (
        <button className="btn primary newdata" type="button" onClick={() => s.switchBatch(s.newBatch!.id)}>
          <Icon name="refresh" />新批次 {fmtStamp(s.newBatch.stamp, true)} · {s.newBatch.total} 单，点击查看
          <span role="button" aria-label="忽略" style={{ marginLeft: 6, opacity: 0.7 }} onClick={(e) => { e.stopPropagation(); s.setNewBatch(null) }}>✕</span>
        </button>
      )}
      <div className="layout">
        <main className="work" ref={work}>
          {m?.stale && (
            <div className="banner warn rise" role="alert"><Icon name="warn" size={17} /><div><b>历史快照</b>　这是 {fmtStamp(m.stamp)} 的数据，投标人数与订单状态可能已变化，联系客户前请回原平台核对。</div>
              {s.batches[0] && s.batches[0].id !== m.batchId && <button className="btn sm" type="button" onClick={() => s.switchBatch(s.batches[0].id)}>回到最新批次</button>}</div>
          )}
          {!!m?.errors.length && (
            <div className="banner warn rise" role="alert"><Icon name="alert" size={17} /><div><b>采集提示</b>　{m.errors.map((e) => e.join('：')).join('　·　')}。</div>
              <button className="btn sm" type="button" onClick={() => onSources()}>查看</button></div>
          )}
          {firstUse && (
            <section className="firstuse glass spot rise" aria-label="首次使用">
              <div className="eyebrow"><span>Getting started</span></div>
              <h1>还没有已发布的批次</h1>
              <p className="lead">今日工作台只展示人工审核后发布的精选订单。先在采集中心发起一次采集，再到候选审核核对来源、预算、竞争和回款证据，确认后发布本批精选。</p>
              <div className="row-gap">
                <button className="btn primary" type="button" onClick={() => navigate('sources')}><Icon name="antenna" />去采集中心</button>
                <button className="btn" type="button" onClick={() => navigate('review')}><Icon name="review" />去候选审核</button>
                <button className="btn plain" type="button" onClick={s.refresh}><Icon name="refresh" />重新检查</button>
              </div>
            </section>
          )}
          {!firstUse && <>
          <Hero visible={visible} onOpen={open} insightsOpen={insights} onToggleInsights={() => setInsights((v) => !v)} />
          <Kpis onSources={() => onSources()} />
          <section className="insights" aria-label="数据概览">
            <div className="card glass spot rise" style={{ animationDelay: '.05s' }}><div className="card-h"><h3>跟进管道</h3><span>点击筛选</span></div>
              <div className="card-b">{m ? <Funnel counts={m.statusCounts} active={s.query.status || ''} onPick={(v) => s.setQuery({ status: v })} /> : <div className="skel" />}</div></div>
            <div className="card glass spot scatter rise" style={{ animationDelay: '.1s' }}><div className="card-h"><h3>竞争 × 预计时薪</h3>
              <div className="legend"><span><i style={{ background: 'var(--c1)' }} />国内</span><span><i style={{ background: 'var(--c2)' }} />海外</span><span>大小 = 优先分</span></div></div>
              <div className="card-b">{m && <Scatter points={m.points} activeId={s.activeId} visible={visible} onPick={open} />}</div></div>
            <div className="card glass spot rise" style={{ animationDelay: '.15s' }}><div className="card-h"><h3>平台分布</h3><span>入选 / 候选</span></div>
              <div className="card-b">{m ? <PlatformBars sources={m.sources} points={m.points} active={s.query.site || ''} onPick={(v) => s.setQuery({ site: v })} /> : <div className="skel" />}</div></div>
          </section>
          <section className="listwrap glass rise" style={{ animationDelay: '.2s' }} aria-label="订单列表">
            <Toolbar ref={search} />
            <OrderList onOpen={open} />
            <Pagination />
          </section>
          <BulkBar />
          </>}
          <div className="hints">
            <span><kbd>⌘K</kbd> 快速搜索</span><span><kbd>/</kbd> 筛选搜索</span><span><kbd>J</kbd><kbd>K</kbd> 上下切换</span><span><kbd>←</kbd><kbd>→</kbd> 翻页</span>
            <span><kbd>X</kbd> 勾选</span><span><kbd>C</kbd> 复制话术</span><span><kbd>O</kbd> 打开原单</span><span><kbd>⌘S</kbd> 保存跟进</span><span><kbd>Esc</kbd> 关闭</span>
          </div>
        </main>
        <div className="scrim" onClick={() => setSheet(false)} />
        <Inspector open={sheet} onClose={() => setSheet(false)} onMove={move} />
      </div>
    </div>
  )
}
