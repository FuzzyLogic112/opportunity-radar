/**
 * 所有 REST 路径集中在这里，后端路由调整时只改这一处。
 * 详见 docs/API_CONTRACT.md
 */
export const EP = {
  token: '/auth/token/',
  tokenRefresh: '/auth/token/refresh/',
  logout: '/auth/logout/',
  me: '/auth/me/',
  batches: '/batches/',
  summary: (batchId?: number) => (batchId ? `/batches/${batchId}/summary/` : '/batches/latest/summary/'),
  orders: '/orders/',
  order: (id: number) => `/orders/${id}/`,
  ordersExport: '/orders/export/',
  lead: (id: number) => `/leads/${id}/`,
  leadsBulk: '/leads/bulk/',
  leadEvents: (id: number) => `/leads/${id}/events/`,
  leadQuotes: (id: number) => `/leads/${id}/quotes/`,
  views: '/views/',
  view: (id: number) => `/views/${id}/`,
  sourceRetry: (site: string) => `/sources/${encodeURIComponent(site)}/retry/`,
} as const
