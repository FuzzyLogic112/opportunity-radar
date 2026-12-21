/**
 * API Service 契约。页面组件只依赖这些接口，不关心数据来自 Mock 还是真实后端。
 * 新增数据源时实现同一组接口，在 services/index.ts 中注册即可。
 */
import type {
  AuthSession, Batch, BatchSummary, BulkLeadPatch, Credentials, LeadEvent, LeadPatch, Order,
  OrderQuery, Paginated, QuoteDraft, QuoteRecord, RealtimeEvent, RealtimeState, SavedView, SourceStatus,
} from '@/types/models'

export interface AuthService {
  login(c: Credentials): Promise<AuthSession>
  /** 用 refresh token 换新 access token；失败返回 null */
  refresh(session: AuthSession): Promise<AuthSession | null>
  me(): Promise<AuthSession['user']>
  logout(): Promise<void>
}

export interface OrdersService {
  listBatches(): Promise<Batch[]>
  getSummary(batchId?: number): Promise<BatchSummary>
  listOrders(q: OrderQuery, signal?: AbortSignal): Promise<Paginated<Order>>
  getOrder(id: number, batchId?: number): Promise<Order>
  updateLead(id: number, patch: LeadPatch): Promise<Pick<Order, 'id' | 'status' | 'note' | 'remindAt' | 'updatedAt'>>
  bulkUpdateLeads(p: BulkLeadPatch): Promise<{ updated: number[] }>
  listEvents(leadId: number): Promise<LeadEvent[]>
  logEvent(leadId: number, kind: LeadEvent['kind'], text: string): Promise<LeadEvent>
  listQuotes(leadId: number): Promise<QuoteRecord[]>
  saveQuote(leadId: number, d: QuoteDraft): Promise<QuoteRecord>
  listViews(): Promise<SavedView[]>
  createView(name: string, query: SavedView['query']): Promise<SavedView>
  deleteView(id: number): Promise<void>
  retrySource(site: string): Promise<SourceStatus>
  exportCsv(q: OrderQuery): Promise<Blob>
}

export type Unsubscribe = () => void
export interface RealtimeService {
  connect(token: string | null): void
  disconnect(): void
  onEvent(fn: (e: RealtimeEvent) => void): Unsubscribe
  onState(fn: (s: RealtimeState) => void): Unsubscribe
  /** 订阅批次频道 */
  subscribeBatch(batchId: number): void
}
