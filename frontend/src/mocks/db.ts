/**
 * 浏览器内 Mock 数据库。只被 services/mock 使用，页面组件不直接引用。
 * 跟进、报价、视图、时间线写入 localStorage，刷新页面后仍保留（仅本机）。
 */
import { hasFast, toPoint } from '@/domain/format'
import { LEAD_STATES } from '@/types/models'
import type { Batch, BatchSummary, LeadEvent, LeadStatus, Order, QuoteRecord, SavedView, SourceStatus } from '@/types/models'
import { buildOrder, SEED_RAW, SEED_SOURCES } from './seed'

interface LeadState { status: LeadStatus; note: string; remindAt: string | null; updatedAt: string | null }
interface Persisted { leads: Record<number, LeadState>; events: LeadEvent[]; quotes: QuoteRecord[]; views: SavedView[]; seq: number }

const KEY = 'radar.mock.v3'
const pad = (n: number) => String(n).padStart(2, '0')
function localStamp(d: Date, h = 9) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(h)}:00:00`
}
const today = new Date()
const yesterday = new Date(Date.now() - 86400000)

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Persisted
  } catch { /* ignore */ }
  const leads: Persisted['leads'] = {}
  for (const r of SEED_RAW) leads[r.id] = { status: r.status ?? '待评估', note: r.note ?? '', remindAt: null, updatedAt: null }
  const now = new Date().toISOString()
  return {
    leads,
    events: SEED_RAW.filter((r) => r.status && r.status !== '待评估').map((r, i) => ({
      id: i + 1, leadId: r.id, kind: 'status' as const, text: `状态更新为「${r.status}」${r.note ? `：${r.note}` : ''}`, at: now, actor: '我',
    })),
    quotes: [],
    views: [
      { id: 1, name: '低竞争 · 有快款', query: { low: true, fast: true, sort: 'score' }, createdAt: now },
      { id: 2, name: '海外高时薪', query: { market: '海外', sort: 'rate' }, createdAt: now },
    ],
    seq: 1000,
  }
}

const P: Persisted = load()
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)) } catch { /* ignore */ } }
export const nextId = () => { P.seq += 1; save(); return P.seq }

/** 批次 → 订单快照（不含跟进状态） */
const batchRows = new Map<number, Order[]>()
const batches: Batch[] = []
const sources = new Map<number, SourceStatus[]>()

function addBatch(id: number, stamp: string, rows: Order[]) {
  batchRows.set(id, rows)
  const stale = stamp.slice(0, 10) !== localStamp(new Date()).slice(0, 10)
  batches.unshift({ id, stamp, stale, total: rows.length })
  batches.sort((a, b) => b.stamp.localeCompare(a.stamp))
  sources.set(id, SEED_SOURCES.map((s) => ({ ...s, selected: rows.filter((r) => r.site === s.site).length, task: 'idle' })))
}
addBatch(1, '2025-01-01T09:00:00', SEED_RAW.slice(0, 2).map((r) => buildOrder(r)))
addBatch(2, localStamp(yesterday), SEED_RAW.slice(0, 18).map((r) => buildOrder(r, r.bids == null ? null : Math.max(0, r.bids - 2))))
addBatch(3, localStamp(today), SEED_RAW.map((r) => buildOrder(r)))

export const db = {
  batches: () => batches.slice(),
  latestId: () => batches[0]?.id,
  addBatch,
  rows(batchId?: number): Order[] {
    const id = batchId ?? batches[0]?.id
    return (batchRows.get(id) ?? []).map((o) => ({ ...o, ...P.leads[o.id] }))
  },
  patchRow(batchId: number, id: number, patch: Partial<Order>) {
    const rows = batchRows.get(batchId)
    const i = rows?.findIndex((r) => r.id === id) ?? -1
    if (rows && i >= 0) rows[i] = { ...rows[i], ...patch }
  },
  lead: (id: number) => P.leads[id],
  setLead(id: number, patch: Partial<LeadState>) {
    P.leads[id] = { ...(P.leads[id] ?? { status: '待评估', note: '', remindAt: null, updatedAt: null }), ...patch, updatedAt: new Date().toISOString() }
    save()
    return P.leads[id]
  },
  events: (leadId: number) => P.events.filter((e) => e.leadId === leadId).sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id),
  addEvent(e: Omit<LeadEvent, 'id'>) { const ev = { ...e, id: nextId() }; P.events.push(ev); save(); return ev },
  quotes: (leadId: number) => P.quotes.filter((q) => q.leadId === leadId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  addQuote(q: Omit<QuoteRecord, 'id'>) { const r = { ...q, id: nextId() }; P.quotes.push(r); save(); return r },
  views: () => P.views.slice(),
  addView(v: Omit<SavedView, 'id'>) { const r = { ...v, id: nextId() }; P.views.push(r); save(); return r },
  delView(id: number) { P.views = P.views.filter((v) => v.id !== id); save() },
  sources: (batchId?: number) => sources.get(batchId ?? batches[0]?.id) ?? [],
  setSource(batchId: number, site: string, patch: Partial<SourceStatus>) {
    const list = sources.get(batchId)
    const i = list?.findIndex((s) => s.site === site) ?? -1
    if (list && i >= 0) list[i] = { ...list[i], ...patch }
    return list?.[i]
  },
  summary(batchId?: number): BatchSummary {
    const id = batchId ?? batches[0]?.id
    const b = batches.find((x) => x.id === id)!
    const rows = db.rows(id)
    const rates = rows.map((r) => r.rate).sort((a, z) => a - z)
    const med = rates.length ? (rates.length % 2 ? rates[(rates.length - 1) / 2] : Math.round((rates[rates.length / 2 - 1] + rates[rates.length / 2]) / 2)) : 0
    const statusCounts = Object.fromEntries(LEAD_STATES.map((s) => [s, rows.filter((r) => r.status === s).length])) as Record<LeadStatus, number>
    const src = db.sources(id)
    return {
      batchId: id, stamp: b.stamp, stale: b.stale, total: rows.length,
      low: rows.filter((r) => r.low).length,
      unknownBids: rows.filter((r) => r.bids == null).length,
      fast: rows.filter(hasFast).length,
      medianRate: med,
      topScore: rows.length ? Math.max(...rows.map((r) => r.score)) : 0,
      pipeline: statusCounts['已报价'] + statusCounts['洽谈中'],
      won: statusCounts['已成交'] + statusCounts['已回款'],
      statusCounts,
      sources: src,
      errors: src.filter((s) => !s.ok).map((s) => [s.site, s.status] as [string, string]),
      points: rows.map(toPoint),
    }
  },
}
