import { env } from '@/config/env'
import { tokenStore } from '@/services/auth/tokenStore'

export class ApiError extends Error {
  status: number
  data: unknown
  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

type Query = Record<string, string | number | boolean | undefined | null>
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  query?: Query
  body?: unknown
  signal?: AbortSignal
  raw?: boolean
  /** 不附带 Authorization（登录接口） */
  anonymous?: boolean
}

/** 401 时由 App 注入的刷新逻辑；返回 true 表示已刷新可重试 */
let refreshHandler: (() => Promise<boolean>) | null = null
let unauthorizedHandler: (() => void) | null = null
export function setAuthHandlers(h: { refresh: () => Promise<boolean>; unauthorized: () => void }) {
  refreshHandler = h.refresh
  unauthorizedHandler = h.unauthorized
}

export function buildQuery(q?: Query): string {
  if (!q) return ''
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '' || v === false) continue
    p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

export async function request<T>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = tokenStore.access()
  if (token && !opts.anonymous) headers.Authorization = `Bearer ${token}`
  let body: BodyInit | undefined
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  let res: Response
  try {
    res = await fetch(env.apiBaseUrl + path + buildQuery(opts.query), {
      method: opts.method || 'GET', headers, body, signal: opts.signal, credentials: 'same-origin',
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, '网络连接失败，请检查网络后重试')
  }
  if (res.status === 401 && !opts.anonymous) {
    if (!retried && refreshHandler && (await refreshHandler())) return request<T>(path, opts, true)
    unauthorizedHandler?.()
    throw new ApiError(401, '登录已失效，请重新登录')
  }
  if (!res.ok) {
    let data: unknown
    try { data = await res.json() } catch { /* not json */ }
    const detail = (data as { detail?: string } | undefined)?.detail
    throw new ApiError(res.status, detail || `请求失败（${res.status}）`, data)
  }
  if (opts.raw) return (await res.blob()) as T
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
