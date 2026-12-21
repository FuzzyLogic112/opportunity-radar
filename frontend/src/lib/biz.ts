/**
 * 新业务模块的通用工具：请求状态、错误文本、金额与时间格式、只接受 http(s) 链接。
 * 只依赖 @/services/business，绝不引用工作台的 Order 类型或 Mock 数据。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { business, businessMode, RadarError } from '@/services/business'
import type { components } from '@/services/business'

export type S = components['schemas']
export { business, businessMode, RadarError }

export const DEMO = businessMode === 'demo'
export const PAGE_SIZE = 30

/** 把任何错误变成可读文本 */
export function errText(e: unknown): string {
  if (e instanceof RadarError) {
    if (e.status === 503 && typeof e.payload === 'string') return e.payload
    const p = e.payload as unknown
    const head = e.status === 401 ? '登录已失效（401）' : e.status === 404 ? '记录不存在或已失效（404）' : e.status === 400 ? '提交内容未通过校验（400）' : `服务返回 ${e.status}`
    const detail = flattenErrors(p)
    return detail ? `${head}：${detail}` : head
  }
  if (e instanceof DOMException && e.name === 'AbortError') return '请求已取消'
  if (e instanceof TypeError) return DEMO ? '业务服务不可达。请确认本机已运行 node mock/mock.mjs（127.0.0.1:8877）。' : '网络连接失败，请检查网络后重试。'
  return (e as Error)?.message || '未知错误'
}

/** 400 可能返回字段对象、detail、数组或 items 下标错误 */
export function flattenErrors(p: unknown, prefix = ''): string {
  if (p == null) return ''
  if (typeof p === 'string') return prefix + p
  if (Array.isArray(p)) return p.map((x, i) => (typeof x === 'object' && x && Object.keys(x).length ? flattenErrors(x, `${prefix}第 ${i + 1} 项 `) : flattenErrors(x, prefix))).filter(Boolean).join('；')
  if (typeof p === 'object') {
    const o = p as Record<string, unknown>
    if (typeof o.detail === 'string' && Object.keys(o).length === 1) return prefix + o.detail
    return Object.entries(o).map(([k, v]) => flattenErrors(v, `${prefix}${k === 'detail' || k === 'non_field_errors' ? '' : k + '：'}`)).filter(Boolean).join('；')
  }
  return prefix + String(p)
}

/** 400 时按字段取错误 */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!(e instanceof RadarError) || e.status !== 400 || typeof e.payload !== 'object' || !e.payload || Array.isArray(e.payload)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(e.payload as Record<string, unknown>)) if (k !== 'detail') out[k] = flattenErrors(v)
  return out
}

export type Load<T> =
  | { state: 'unavailable' }
  | { state: 'loading'; data?: T }
  | { state: 'ready'; data: T }
  | { state: 'error'; error: string; status?: number; data?: T }

/** 读取型请求：自动取消、保留旧数据、手动重试。不要用于写操作。 */
export function useBiz<T>(fn: (signal: AbortSignal) => Promise<T>, deps: unknown[], enabled = true) {
  const [s, setS] = useState<Load<T>>(businessMode === 'unavailable' ? { state: 'unavailable' } : { state: 'loading' })
  const [nonce, setNonce] = useState(0)
  const fnRef = useRef(fn)
  fnRef.current = fn
  useEffect(() => {
    if (businessMode === 'unavailable') { setS({ state: 'unavailable' }); return }
    if (!enabled) return
    const ac = new AbortController()
    setS((o) => ({ state: 'loading', data: 'data' in o ? o.data : undefined }))
    fnRef.current(ac.signal).then(
      (data) => { if (!ac.signal.aborted) setS({ state: 'ready', data }) },
      (e) => { if (!ac.signal.aborted) setS((o) => ({ state: 'error', error: errText(e), status: e instanceof RadarError ? e.status : undefined, data: 'data' in o ? o.data : undefined })) },
    )
    return () => ac.abort()
  }, [...deps, nonce, enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return [s, reload] as const
}

/** 页面之间的数据变更广播：写入成功后通知其他页面与顶栏刷新 */
export type BizTopic = 'orders' | 'payments' | 'clients' | 'runs' | 'sources' | 'notifications' | 'settings' | 'quotes' | 'activities'
export function emitBiz(...topics: BizTopic[]) { dispatchEvent(new CustomEvent('biz:changed', { detail: topics })) }
export function useBizChanged(topics: BizTopic[], fn: () => void) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    const f = (e: Event) => { const t = (e as CustomEvent<BizTopic[]>).detail; if (t.some((x) => topics.includes(x))) ref.current() }
    addEventListener('biz:changed', f)
    return () => removeEventListener('biz:changed', f)
  }, [topics.join()]) // eslint-disable-line react-hooks/exhaustive-deps
}

/* ---------- 格式 ---------- */
export function money(v: number | string | null | undefined, opts: { sign?: boolean } = {}) {
  const n = Number(v)
  if (v === null || v === undefined || v === '' || !Number.isFinite(n)) return '—'
  const s = Math.abs(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${n < 0 ? '−' : opts.sign && n > 0 ? '+' : ''}¥${s}`
}
export const dec2 = (v: string | number) => Number(v).toFixed(2)
/** 话术中的金额：去掉小数末尾多余的零，不加千分位 */
export const plainAmount = (v: string | number) => String(Number(Number(v).toFixed(2)))

export function fmtTime(iso?: string | null, withYear = false) {
  if (!iso) return '—'
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return iso
  return new Date(t).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', ...(withYear ? { year: 'numeric' } : {}), month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
/** datetime-local 输入值（北京时间）↔ ISO */
export function toLocalInput(iso?: string | null) {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const d = new Date(t + 8 * 3600_000)
  return d.toISOString().slice(0, 16)
}
export function fromLocalInput(v: string): string | null {
  if (!v) return null
  return new Date(`${v}:00+08:00`).toISOString()
}

export const safeUrl = (u?: string | null) => (u && /^https?:\/\//i.test(u) ? u : null)

export const MARKET_LABEL: Record<string, string> = { cn: '国内', intl: '海外' }
export const KIND_LABEL: Record<S['KindEnum'], string> = { income: '收入', refund: '退款', fee: '手续费', ai: 'AI 成本', cost: '其他成本' }
export const STATUSES: S['StatusEnum'][] = ['待评估', '已收藏', '待报价', '已报价', '洽谈中', '已成交', '制作中', '待验收', '已完成', '已回款', '已放弃']
export const RUN_STATUS: Record<string, { label: string; tone: string }> = {
  queued: { label: '排队中', tone: 'warn' }, collecting: { label: '采集中', tone: 'warn' },
  review: { label: '待复核', tone: 'accent' }, published: { label: '已发布', tone: 'good' }, failed: { label: '失败', tone: 'bad' },
}

/** run.sources 兼容 {平台:[数量,文本]}、数组、空对象 */
export function parseRunSources(v: unknown): { name: string; count: number | null; text: string }[] {
  if (!v) return []
  if (Array.isArray(v)) return v.map((x, i) => (typeof x === 'object' && x ? { name: String((x as Record<string, unknown>).name ?? `来源 ${i + 1}`), count: numOrNull((x as Record<string, unknown>).count), text: String((x as Record<string, unknown>).status ?? (x as Record<string, unknown>).detail ?? '') } : { name: String(x), count: null, text: '' }))
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([name, x]) => {
    if (Array.isArray(x)) return { name, count: numOrNull(x[0]), text: x.slice(1).map(String).join(' ') }
    if (typeof x === 'object' && x) return { name, count: numOrNull((x as Record<string, unknown>).count), text: String((x as Record<string, unknown>).status ?? (x as Record<string, unknown>).detail ?? '') }
    return { name, count: typeof x === 'number' ? x : null, text: typeof x === 'string' ? x : '' }
  })
  return [{ name: '来源', count: null, text: String(v) }]
}
/** run.errors 兼容数组、对象、文本 */
export function parseRunErrors(v: unknown): string[] {
  if (!v) return []
  if (typeof v === 'string') return v.trim() ? [v] : []
  if (Array.isArray(v)) return v.map((x) => (Array.isArray(x) ? x.join('：') : typeof x === 'object' && x ? flattenErrors(x) : String(x))).filter(Boolean)
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}：${flattenErrors(x)}`)
  return [String(v)]
}
const numOrNull = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)

/** 订单分页一次最多 30 条：需要全部来源/客户名称时逐页读取（上限 10 页） */
export async function listAll<T>(fn: (page: number) => Promise<{ count: number; next?: string | null; results: T[] }>, max = 10): Promise<{ items: T[]; complete: boolean }> {
  const items: T[] = []
  for (let p = 1; p <= max; p++) {
    const r = await fn(p)
    items.push(...r.results)
    if (!r.next) return { items, complete: true }
  }
  return { items, complete: false }
}

/** 媒体查询（窄屏用底部弹层等） */
export function useMedia(q: string) {
  const [m, setM] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => { const mq = matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); f(); return () => mq.removeEventListener('change', f) }, [q])
  return m
}
