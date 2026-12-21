/**
 * Mock 实现：与 http 实现遵守同一份契约（services/contracts.ts），
 * 在浏览器内完成搜索 / 筛选 / 排序 / 分页，模拟网络延迟与错误。
 *
 * 测试失败路径：在备注中写入 “#fail” 再保存，Mock 会返回 500。
 */
import { env } from '@/config/env'
import { hasFast, market } from '@/domain/format'
import { hourlyRate } from '@/domain/scoring'
import { db, nextId } from '@/mocks/db'
import { buildOrder, SEED_RAW } from '@/mocks/seed'
import { ApiError } from '@/services/http/client'
import type { AuthService, OrdersService, RealtimeService } from '@/services/contracts'
import type { AuthSession, Order, OrderQuery, RealtimeEvent, RealtimeState } from '@/types/models'

const wait = (ms = env.mockLatency) => new Promise((r) => setTimeout(r, ms * (0.6 + Math.random() * 0.8)))
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const now = () => new Date().toISOString()

/* ---------------- auth ---------------- */
export const mockAuth: AuthService = {
  async login(c) {
    await wait()
    if (!c.username.trim() || !c.password) throw new ApiError(400, '请输入账号和密码')
    if (c.password.length < 4) throw new ApiError(401, '账号或密码错误（Mock：密码至少 4 位）')
    // 演示用的随机会话标识，并非真实凭证
    const session: AuthSession = {
      user: { id: 1, username: c.username.trim(), displayName: c.username.trim() },
      access: `mock.${crypto.randomUUID()}`,
      refresh: `mock.${crypto.randomUUID()}`,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    }
    return session
  },
  async refresh(s) { await wait(120); return { ...s, access: `mock.${crypto.randomUUID()}`, expiresAt: new Date(Date.now() + 3600_000).toISOString() } },
  async me() { await wait(); return { id: 1, username: 'demo', displayName: '演示用户' } },
  async logout() { await wait(120) },
}

/* ---------------- orders ---------------- */
function applyQuery(rows: Order[], q: OrderQuery) {
  const term = (q.q || '').trim().toLowerCase()
  const out = rows.filter((x) =>
    (!term || [x.title, x.name, x.site, x.brief, x.note].join(' ').toLowerCase().includes(term)) &&
    (!q.market || market(x) === q.market) &&
    (!q.site || x.site === q.site) &&
    (!q.status || x.status === q.status) &&
    (!q.low || x.low) &&
    (!q.fast || hasFast(x)))
  const by = {
    score: (a: Order, b: Order) => b.score - a.score,
    bids: (a: Order, b: Order) => (a.bids ?? 1e6) - (b.bids ?? 1e6) || b.score - a.score,
    hours: (a: Order, b: Order) => a.hours - b.hours || b.score - a.score,
    rate: (a: Order, b: Order) => b.rate - a.rate || b.score - a.score,
  }[q.sort || 'score']
  return out.sort(by)
}

export const mockOrders: OrdersService = {
  async listBatches() { await wait(); return clone(db.batches()) },
  async getSummary(batchId) { await wait(); return clone(db.summary(batchId)) },
  async listOrders(q, signal) {
    await wait()
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError')
    const all = applyQuery(db.rows(q.batchId), q)
    const pageSize = Math.max(1, Math.min(100, q.pageSize || 20))
    const pages = Math.max(1, Math.ceil(all.length / pageSize))
    const page = Math.min(Math.max(1, q.page || 1), pages)
    return { count: all.length, page, pageSize, results: clone(all.slice((page - 1) * pageSize, page * pageSize)) }
  },
  async getOrder(id, batchId) {
    await wait()
    const o = db.rows(batchId).find((r) => r.id === id)
    if (!o) throw new ApiError(404, '订单不存在')
    return clone(o)
  },
  async updateLead(id, patch) {
    await wait()
    if (patch.note && patch.note.includes('#fail')) throw new ApiError(500, 'Mock：模拟服务器错误')
    if (patch.note && patch.note.length > 2000) throw new ApiError(400, '备注最多 2000 字')
    const before = db.lead(id)
    const s = db.setLead(id, patch)
    if (patch.status && patch.status !== before?.status) db.addEvent({ leadId: id, kind: 'status', text: `状态：${before?.status ?? '—'} → ${patch.status}`, at: now(), actor: '我' })
    if (patch.note !== undefined && patch.note !== before?.note && patch.note) db.addEvent({ leadId: id, kind: 'note', text: patch.note, at: now(), actor: '我' })
    if (patch.remindAt !== undefined && patch.remindAt !== before?.remindAt) db.addEvent({ leadId: id, kind: 'remind', text: patch.remindAt ? `设置跟进提醒：${new Date(patch.remindAt).toLocaleString('zh-CN')}` : '取消跟进提醒', at: now(), actor: '我' })
    return { id, ...s }
  },
  async bulkUpdateLeads(p) {
    await wait()
    for (const id of p.ids) {
      const before = db.lead(id)
      db.setLead(id, { status: p.status })
      if (before?.status !== p.status) db.addEvent({ leadId: id, kind: 'status', text: `批量更新：${before?.status ?? '—'} → ${p.status}`, at: now(), actor: '我' })
    }
    return { updated: p.ids.slice() }
  },
  async listEvents(leadId) { await wait(160); return clone(db.events(leadId)) },
  async logEvent(leadId, kind, text) { await wait(60); return db.addEvent({ leadId, kind, text, at: now(), actor: '我' }) },
  async listQuotes(leadId) { await wait(160); return clone(db.quotes(leadId)) },
  async saveQuote(leadId, d) {
    await wait()
    const o = db.rows().find((r) => r.id === leadId) ?? db.rows(1).find((r) => r.id === leadId)
    const fx = o?.fx ?? 1
    const rec = db.addQuote({ leadId, ...d, currency: o?.currency ?? 'CNY', rate: hourlyRate(d.price, fx, d.cost, d.hours), createdAt: now() })
    db.addEvent({ leadId, kind: 'quote', text: `保存报价 ${rec.currency} ${d.price} · ${d.hours} 小时 · 预计 ¥${rec.rate}/时`, at: now(), actor: '我' })
    return rec
  },
  async listViews() { await wait(120); return clone(db.views()) },
  async createView(name, query) { await wait(); if (!name.trim()) throw new ApiError(400, '请输入视图名称'); return db.addView({ name: name.trim(), query, createdAt: now() }) },
  async deleteView(id) { await wait(); db.delView(id) },
  async retrySource(site) {
    await wait()
    const b = db.latestId()
    const s = db.setSource(b, site, { task: 'queued', status: '已排队' })
    if (!s) throw new ApiError(404, '平台不存在')
    // 模拟 Celery 任务推进，通过实时通道推送
    setTimeout(() => mockBus.emit({ type: 'source.status', source: db.setSource(b, site, { task: 'running', status: '采集中…' })!, at: now() }), 1200)
    setTimeout(() => mockBus.emit({ type: 'source.status', source: db.setSource(b, site, { task: 'done', status: '已读取', ok: true, candidates: 6 })!, at: now() }), 3600)
    return clone(s)
  },
  async exportCsv(q) {
    await wait()
    const rows = applyQuery(db.rows(q.batchId), q)
    const head = ['ID', '项目', '原标题', '平台', '市场', '优先分', '投标', '报价', '预算', '工时', '预计时薪(CNY)', '状态', '备注', '链接']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [head, ...rows.map((r) => [r.id, r.name, r.title, r.site, market(r), r.score, r.bids ?? '未知', r.quote, r.budget, r.hours, r.rate, r.status, r.note, r.url])]
    return new Blob(['\ufeff' + lines.map((l) => l.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  },
}

/* ---------------- realtime ---------------- */
const mockBus = (() => {
  const fns = new Set<(e: RealtimeEvent) => void>()
  return { emit: (e: RealtimeEvent) => fns.forEach((f) => f(e)), on: (f: (e: RealtimeEvent) => void) => { fns.add(f); return () => { fns.delete(f) } } }
})()

export function createMockRealtime(): RealtimeService {
  const st = new Set<(s: RealtimeState) => void>()
  let timers: ReturnType<typeof setTimeout>[] = []
  let batch: number | null = null
  let ticks = 0
  const setState = (s: RealtimeState) => st.forEach((f) => f(s))
  function tick() {
    ticks++
    const b = batch ?? db.latestId()
    if (b === db.latestId()) {
      const rows = db.rows(b).filter((r) => r.bids != null)
      const o = rows[Math.floor(Math.random() * rows.length)]
      if (o) {
        const bids = (o.bids ?? 0) + 1 + Math.floor(Math.random() * 2)
        const re = buildOrder(SEED_RAW.find((r) => r.id === o.id)!, bids)
        const patch = { bids, parts: re.parts, score: re.score, low: re.low }
        db.patchRow(b, o.id, patch)
        mockBus.emit({ type: 'order.updated', order: { id: o.id, ...patch }, at: now() })
        mockBus.emit({ type: 'notice', level: bids > 10 && o.low ? 'warn' : 'info', text: `「${o.name}」投标人数 ${o.bids} → ${bids}`, at: now() })
      }
    }
    if (ticks === 4) {
      const id = nextId()
      const d = new Date()
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`
      db.addBatch(id, stamp, SEED_RAW.map((r) => buildOrder(r, r.bids == null ? null : r.bids + 1)))
      mockBus.emit({ type: 'batch.created', batch: db.batches().find((x) => x.id === id)!, at: now() })
    }
    timers.push(setTimeout(tick, 16000 + Math.random() * 9000))
  }
  return {
    connect() {
      setState('connecting')
      timers.push(setTimeout(() => { setState('open'); timers.push(setTimeout(tick, 9000)) }, 600))
    },
    disconnect() { timers.forEach(clearTimeout); timers = []; setState('closed') },
    onEvent: (f) => mockBus.on(f),
    onState(f) { st.add(f); return () => { st.delete(f) } },
    subscribeBatch(b) { batch = b },
  }
}
