/**
 * 商机雷达 V3 统一数据结构。
 * 字段命名沿用 V2 采集数据（orders.json）以便后端平滑迁移；新增能力字段均标注 V3。
 * 金额约定：rate 为人民币估算时薪；price / quote / budget 为项目原币。
 */

/** 跟进状态（顺序即管道顺序） */
export const LEAD_STATES = ['待评估', '已收藏', '待报价', '已报价', '洽谈中', '已成交', '制作中', '待验收', '已完成', '已回款', '已放弃'] as const
export type LeadStatus = (typeof LEAD_STATES)[number]

export type Market = '国内' | '海外'
export type Currency = 'CNY' | 'USD' | 'EUR' | 'GBP' | string

/** 评分五项，顺序固定：竞争、成交条件、回款、交付速度、预计时薪 */
export type ScoreParts = [competition: number, fit: number, payout: number, speed: number, money: number]
export const SCORE_PARTS_META = [
  { key: 'competition', label: '竞争', max: 35 },
  { key: 'fit', label: '成交条件', max: 25 },
  { key: 'payout', label: '回款', max: 20 },
  { key: 'speed', label: '交付速度', max: 10 },
  { key: 'money', label: '预计时薪', max: 10 },
] as const

/** 一条订单（某批次中的报价快照 + 线索的跟进状态） */
export interface Order {
  /** 线索 ID（跨批次稳定，跟进记录挂在线索上） */
  id: number
  name: string
  /** 平台原标题（可能是英文） */
  title: string
  url: string
  site: string
  /** null = 未知；0 = 未发现投标 */
  bids: number | null
  price: number
  /** 折算人民币系数 */
  fx: number
  hours: number
  days: string
  currency: Currency
  /** 额外成本（人民币） */
  cost: number
  quote: string
  /** 0 / 5 / 10 / 15 */
  clarity: number
  open: boolean
  repeat: boolean
  funded: boolean
  quick: boolean
  proof: string
  status: LeadStatus
  note: string
  risk: string
  brief: string
  budget: string
  when: string
  /** 客户语言报价话术（只用于复制） */
  message: string
  /** 人民币估算时薪 */
  rate: number
  /** 平台回款说明 */
  pay: string
  /** 平台回款规则链接，可为空 */
  rule: string
  parts: ScoreParts
  /** bids ≤ 10 */
  low: boolean
  score: number
  /** V3：下次跟进提醒（ISO 8601），可空 */
  remindAt?: string | null
  /** V3：最近一次跟进时间（ISO 8601） */
  updatedAt?: string | null
}

export interface Batch {
  id: number
  /** 采集时间，ISO 本地时间（Asia/Shanghai） */
  stamp: string
  /** 是否为当天以前的历史快照 */
  stale: boolean
  total: number
}

/** 平台采集状态 */
export interface SourceStatus {
  site: string
  candidates: number
  selected: number
  status: string
  ok: boolean
  /** V3：重试任务状态（Celery） */
  task?: 'idle' | 'queued' | 'running' | 'done' | 'failed'
}

/** 批次概览（图表与指标用；不受分页影响） */
export interface BatchSummary {
  batchId: number
  stamp: string
  stale: boolean
  total: number
  low: number
  unknownBids: number
  fast: number
  medianRate: number
  topScore: number
  pipeline: number
  won: number
  statusCounts: Record<LeadStatus, number>
  sources: SourceStatus[]
  errors: Array<[site: string, message: string]>
  /** 每单一个点：雷达与散点图使用 */
  points: OrderPoint[]
}

export interface OrderPoint {
  id: number
  name: string
  site: string
  score: number
  bids: number | null
  rate: number
  currency: Currency
  status: LeadStatus
  low: boolean
  fast: boolean
}

export type SortKey = 'score' | 'bids' | 'hours' | 'rate'
export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'score', label: '综合优先' },
  { key: 'bids', label: '竞争最少' },
  { key: 'hours', label: '交付最快' },
  { key: 'rate', label: '时薪最高' },
]

/** 列表查询（全部交给服务端完成：搜索 / 筛选 / 排序 / 分页） */
export interface OrderQuery {
  batchId?: number
  q?: string
  market?: Market | ''
  site?: string
  status?: LeadStatus | ''
  low?: boolean
  fast?: boolean
  sort?: SortKey
  page?: number
  pageSize?: number
}

export interface Paginated<T> {
  count: number
  page: number
  pageSize: number
  results: T[]
}

/** 跟进更新 */
export interface LeadPatch {
  status?: LeadStatus
  note?: string
  remindAt?: string | null
}

export interface BulkLeadPatch {
  ids: number[]
  status: LeadStatus
}

/** V3：报价记录 */
export interface QuoteDraft {
  price: number
  hours: number
  cost: number
  message: string
}
export interface QuoteRecord extends QuoteDraft {
  id: number
  leadId: number
  currency: Currency
  rate: number
  createdAt: string
}

/** V3：跟进时间线 */
export type LeadEventKind = 'status' | 'note' | 'quote' | 'remind' | 'copy' | 'system'
export interface LeadEvent {
  id: number
  leadId: number
  kind: LeadEventKind
  text: string
  at: string
  actor: string
}

/** V3：保存的筛选视图 */
export interface SavedView {
  id: number
  name: string
  query: Omit<OrderQuery, 'page' | 'batchId'>
  createdAt: string
}

/** 认证 */
export interface AuthUser {
  id: number
  username: string
  displayName: string
}
export interface AuthSession {
  user: AuthUser
  /** 访问令牌只保存在内存 / sessionStorage，不写入代码与日志 */
  access: string
  refresh?: string
  expiresAt?: string
}
export interface Credentials {
  username: string
  password: string
}

/** 实时事件（WebSocket） */
export type RealtimeEvent =
  | { type: 'order.updated'; order: Partial<Order> & { id: number }; at: string }
  | { type: 'lead.updated'; leadId: number; status: LeadStatus; note: string; at: string; actor: string }
  | { type: 'batch.created'; batch: Batch; at: string }
  | { type: 'source.status'; source: SourceStatus; at: string }
  | { type: 'notice'; level: 'info' | 'warn' | 'error'; text: string; at: string }

export type RealtimeState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

export interface Notice {
  id: string
  level: 'info' | 'warn' | 'error' | 'success'
  text: string
  at: string
  leadId?: number
  read: boolean
}

