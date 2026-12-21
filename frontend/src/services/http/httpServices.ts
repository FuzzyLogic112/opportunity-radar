import type { AuthService, OrdersService } from '@/services/contracts'
import type { AuthSession, OrderQuery } from '@/types/models'
import { EP } from './endpoints'
import { request } from './client'

/** DRF 风格查询参数：?q=&market=&site=&status=&low=1&fast=1&ordering=&page=&page_size= */
export function toApiQuery(q: OrderQuery) {
  const ordering = { score: '-score', bids: 'bids', hours: 'hours', rate: '-rate' }[q.sort || 'score']
  return {
    batch: q.batchId, q: q.q, market: q.market, site: q.site, status: q.status,
    low: q.low ? 1 : undefined, fast: q.fast ? 1 : undefined, ordering,
    page: q.page, page_size: q.pageSize,
  }
}

export const httpAuth: AuthService = {
  login: (c) => request<AuthSession>(EP.token, { method: 'POST', body: c, anonymous: true }),
  async refresh(s) {
    if (!s.refresh) return null
    try {
      const r = await request<{ access: string; refresh?: string; expiresAt?: string }>(EP.tokenRefresh, { method: 'POST', body: { refresh: s.refresh }, anonymous: true })
      return { ...s, ...r }
    } catch { return null }
  },
  me: () => request(EP.me),
  logout: () => request<void>(EP.logout, { method: 'POST' }).catch(() => undefined),
}

export const httpOrders: OrdersService = {
  listBatches: () => request(EP.batches),
  getSummary: (batchId) => request(EP.summary(batchId)),
  listOrders: (q, signal) => request(EP.orders, { query: toApiQuery(q), signal }),
  getOrder: (id, batchId) => request(EP.order(id), { query: { batch: batchId } }),
  updateLead: (id, patch) => request(EP.lead(id), { method: 'PATCH', body: patch }),
  bulkUpdateLeads: (p) => request(EP.leadsBulk, { method: 'PATCH', body: p }),
  listEvents: (id) => request(EP.leadEvents(id)),
  logEvent: (id, kind, text) => request(EP.leadEvents(id), { method: 'POST', body: { kind, text } }),
  listQuotes: (id) => request(EP.leadQuotes(id)),
  saveQuote: (id, d) => request(EP.leadQuotes(id), { method: 'POST', body: d }),
  listViews: () => request(EP.views),
  createView: (name, query) => request(EP.views, { method: 'POST', body: { name, query } }),
  deleteView: (id) => request<void>(EP.view(id), { method: 'DELETE' }),
  retrySource: (site) => request(EP.sourceRetry(site), { method: 'POST' }),
  exportCsv: (q) => request<Blob>(EP.ordersExport, { query: toApiQuery({ ...q, page: undefined, pageSize: undefined }), raw: true }),
}
