import {env} from '@/config/env'
import {request} from '@/services/http/client'
/**
 * 工作台状态：批次、概览、列表查询（服务端分页 / 搜索 / 筛选 / 排序）、选中订单、
 * 批量选择、保存视图、通知与实时事件。组件只通过 RadarContext 使用这里的状态与动作。
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, ApiError } from '@/services'
import { tokenStore } from '@/services/auth/tokenStore'
import { toast } from '@/components/ui/Island'
import { hasFast } from '@/domain/format'
import type {
  Batch, BatchSummary, LeadPatch, LeadStatus, Notice, Order, OrderQuery, Paginated, RealtimeEvent, RealtimeState, SavedView,
} from '@/types/models'

const QKEY = 'radar.query'
export const DEFAULT_QUERY: OrderQuery = { q: '', market: '', site: '', status: '', low: false, fast: false, sort: 'score', page: 1, pageSize: 20 }

function initialQuery(): OrderQuery {
  const u = new URLSearchParams(location.search)
  let saved: Partial<OrderQuery> = {}
  try { saved = JSON.parse(sessionStorage.getItem(QKEY) || '{}') } catch { /* ignore */ }
  const q: OrderQuery = { ...DEFAULT_QUERY, ...saved }
  const b = u.get('batch')
  if (b && /^\d+$/.test(b)) q.batchId = Number(b)
  return q
}

export function useRadarStore() {
  const [batches, setBatches] = useState<Batch[]>([])
  const [batchesLoaded, setBatchesLoaded] = useState(false)
  const [query, setQueryState] = useState<OrderQuery>(initialQuery)
  const [summary, setSummary] = useState<BatchSummary | null>(null)
  const [page, setPage] = useState<Paginated<Order> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [extraOrder, setExtraOrder] = useState<Order | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [views, setViews] = useState<SavedView[]>([])
  const [notices, setNotices] = useState<Notice[]>([])
  const [rt, setRt] = useState<RealtimeState>('idle')
  const [newBatch, setNewBatch] = useState<Batch | null>(null)
  const [flash, setFlash] = useState<Set<number>>(new Set())
  const [nonce, setNonce] = useState(0)
  const abort = useRef<AbortController | null>(null)

  const batchId = query.batchId ?? batches[0]?.id

  /* ---------- loaders ---------- */
  const loadSummary = useCallback(async () => {
    try { setSummary(await api.orders.getSummary(query.batchId)) } catch (e) { if (!(e instanceof DOMException)) setError((e as Error).message) }
  }, [query.batchId])

  useEffect(() => {
    api.orders.listBatches().then((b) => { setBatches(b); setBatchesLoaded(true) }).catch((e: Error) => setError(e.message))
    api.orders.listViews().then(setViews).catch(() => undefined)
  }, [])

  useEffect(() => { void loadSummary() }, [loadSummary, nonce])

  useEffect(() => {
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setLoading(true)
    const t = setTimeout(async () => {
      try {
        const r = await api.orders.listOrders(query, ac.signal)
        if (ac.signal.aborted) return
        setPage(r)
        setError(null)
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message)
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    }, query.q ? 160 : 0)
    try { const { batchId: _b, ...rest } = query; void _b; sessionStorage.setItem(QKEY, JSON.stringify({ ...rest, page: 1 })) } catch { /* ignore */ }
    return () => { clearTimeout(t); ac.abort() }
  }, [query, nonce])

  /* keep a valid selection */
  useEffect(() => {
    if (!page) return
    if (activeId == null || (!page.results.some((r) => r.id === activeId) && extraOrder?.id !== activeId)) {
      if (window.matchMedia('(min-width:1101px)').matches || activeId != null) setActiveId(page.results[0]?.id ?? null)
    }
  }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeOrder = useMemo(
    () => page?.results.find((r) => r.id === activeId) ?? (extraOrder?.id === activeId ? extraOrder : null),
    [page, activeId, extraOrder],
  )

  /* ---------- actions ---------- */
  const setQuery = useCallback((patch: Partial<OrderQuery>, keepPage = false) => {
    setQueryState((q) => ({ ...q, ...patch, page: keepPage ? (patch.page ?? q.page) : 1 }))
    if (!keepPage) setSelected(new Set())
  }, [])
  const clearFilters = useCallback(() => setQuery({ q: '', market: '', site: '', status: '', low: false, fast: false }), [setQuery])
  const refresh = useCallback(() => { setNonce((n) => n + 1); api.orders.listBatches().then((b) => { setBatches(b); setBatchesLoaded(true) }).catch(() => undefined) }, [])

  const switchBatch = useCallback((id: number) => {
    const u = new URL(location.href)
    u.searchParams.set('batch', String(id))
    history.replaceState(null, '', u)
    setNewBatch(null)
    setQueryState((q) => ({ ...q, batchId: id, page: 1 }))
    setSelected(new Set())
  }, [])

  const select = useCallback(async (id: number | null) => {
    setActiveId(id)
    if (id == null) return
    if (!page?.results.some((r) => r.id === id)) {
      try { setExtraOrder(await api.orders.getOrder(id, query.batchId)) } catch (e) { toast((e as Error).message, true) }
    }
  }, [page, query.batchId])

  const applyLead = useCallback((id: number, patch: Partial<Order>) => {
    setPage((p) => (p ? { ...p, results: p.results.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : p))
    setExtraOrder((o) => (o && o.id === id ? { ...o, ...patch } : o))
    setSummary((s) => {
      if (!s) return s
      const points = s.points.map((pt) => (pt.id === id && patch.status ? { ...pt, status: patch.status as LeadStatus } : pt))
      const statusCounts = { ...s.statusCounts }
      if (patch.status) {
        const before = s.points.find((p) => p.id === id)?.status
        if (before && before !== patch.status) { statusCounts[before]--; statusCounts[patch.status as LeadStatus]++ }
      }
      return { ...s, points, statusCounts, pipeline: statusCounts['已报价'] + statusCounts['洽谈中'], won: statusCounts['已成交'] + statusCounts['制作中'] + statusCounts['待验收'] + statusCounts['已完成'] + statusCounts['已回款'] }
    })
  }, [])

  const saveLead = useCallback(async (id: number, patch: LeadPatch) => {
    const r = await api.orders.updateLead(id, patch)
    applyLead(id, r)
    return r
  }, [applyLead])

  const bulkUpdate = useCallback(async (status: LeadStatus) => {
    const ids = [...selected]
    if (!ids.length) return
    try {
      const r = await api.orders.bulkUpdateLeads({ ids, status })
      r.updated.forEach((id) => applyLead(id, { status }))
      toast(`已将 ${r.updated.length} 单设为「${status}」`)
      setSelected(new Set())
    } catch (e) { toast((e as Error).message, true) }
  }, [selected, applyLead])

  const toggleSelect = useCallback((id: number) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n }), [])
  const selectAllOnPage = useCallback((on: boolean) => setSelected(on ? new Set(page?.results.map((r) => r.id)) : new Set()), [page])

  const createView = useCallback(async (name: string) => {
    const { q, market, site, status, low, fast, sort, pageSize } = query
    try {
      const v = await api.orders.createView(name, { q, market, site, status, low, fast, sort, pageSize })
      setViews((x) => [...x, v]); toast(`已保存视图「${v.name}」`)
    } catch (e) { toast((e as Error).message, true) }
  }, [query])
  const deleteView = useCallback(async (id: number) => {
    try { await api.orders.deleteView(id); setViews((x) => x.filter((v) => v.id !== id)); toast('视图已删除') } catch (e) { toast((e as Error).message, true) }
  }, [])
  const applyView = useCallback((v: SavedView) => { setQuery({ ...DEFAULT_QUERY, ...v.query }); toast(`已切换到「${v.name}」`) }, [setQuery])

  const retrySource = useCallback(async (site: string) => {
    try {
      const s = await api.orders.retrySource(site)
      setSummary((x) => (x ? { ...x, sources: x.sources.map((o) => (o.site === site ? s : o)) } : x))
      toast(`已提交「${site}」重新采集任务`)
    } catch (e) { toast((e as Error).message, true) }
  }, [])

  const exportCsv = useCallback(async () => {
    try {
      const blob = await api.orders.exportCsv(query)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `商机雷达_${(summary?.stamp || '').slice(0, 10) || 'export'}.csv`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      toast('已导出当前筛选结果')
    } catch (e) { toast((e as Error).message, true) }
  }, [query, summary])

  const pushNotice = useCallback((n: Omit<Notice, 'id' | 'read'>) => {
    setNotices((x) => [{ ...n, id: crypto.randomUUID(), read: false }, ...x].slice(0, 50))
  }, [])
  const loadNotices = useCallback(() => {
    if(!env.isMock)void request<Notice[]>('/notices/').then(items=>setNotices(prev=>[...prev.filter(v=>v.id.includes('-')), ...items].slice(0,50))).catch(()=>undefined)
  },[])
  useEffect(loadNotices,[loadNotices])
  const markAllRead = useCallback(() => {
    setNotices((x) => x.map((n) => n.id.includes('-') ? { ...n, read: true } : n))
  }, [])

  /* ---------- realtime ---------- */
  useEffect(() => {
    const offS = api.realtime.onState(setRt)
    const offE = api.realtime.onEvent((e: RealtimeEvent) => {
      switch (e.type) {
        case 'order.updated': {
          const { id, ...patch } = e.order
          applyLead(id,patch)
          setFlash((f) => new Set(f).add(id))
          setTimeout(() => setFlash((f) => { const n = new Set(f); n.delete(id); return n }), 1700)
          break
        }
        case 'lead.updated':
          applyLead(e.leadId, { status: e.status, note: e.note })
          pushNotice({ level: 'info', text: `${e.actor} 更新了跟进：${e.status}`, at: e.at, leadId: e.leadId })
          break
        case 'batch.created':
          setBatches((b) => (b.some((x) => x.id === e.batch.id) ? b : [e.batch, ...b]))
          setNewBatch(e.batch)
          pushNotice({ level: 'success', text: `新批次已采集：${e.batch.total} 单`, at: e.at })
          break
        case 'source.status':
          setSummary((s) => (s ? { ...s, sources: s.sources.map((o) => (o.site === e.source.site ? e.source : o)), errors: s.errors.filter(([site]) => site !== e.source.site || !e.source.ok) } : s))
          if (e.source.task === 'done') { pushNotice({ level: 'success', text: `「${e.source.site}」重新采集完成`, at: e.at }); toast(`「${e.source.site}」采集完成`) }
          break
        case 'notice':
          if(!env.isMock){loadNotices();break}
          pushNotice({ level: e.level, text: e.text, at: e.at })
          break
      }
    })
    api.realtime.connect(tokenStore.access())
    return () => { offS(); offE(); api.realtime.disconnect() }
  }, [applyLead, pushNotice])

  useEffect(() => { if (batchId != null) api.realtime.subscribeBatch(batchId) }, [batchId])

  const fastCount = useMemo(() => summary?.points.filter((p) => p.fast).length ?? 0, [summary])

  return {
    batches, batchesLoaded, batchId, query, setQuery, clearFilters, summary, page, loading, error, refresh, switchBatch,
    activeId, activeOrder, select, saveLead, selected, toggleSelect, selectAllOnPage, bulkUpdate, setSelected,
    views, createView, deleteView, applyView, retrySource, exportCsv,
    notices, markAllRead, rt, newBatch, setNewBatch, flash, fastCount, hasFast,
  }
}

export type RadarStore = ReturnType<typeof useRadarStore>
export const RadarContext = createContext<RadarStore | null>(null)
export function useRadar() {
  const v = useContext(RadarContext)
  if (!v) throw new Error('RadarContext missing')
  return v
}
export { ApiError }
