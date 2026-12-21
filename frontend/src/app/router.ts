/**
 * 轻量路由：生产环境只有根路径，页面状态放在查询参数 ?view=…。
 * 支持刷新、前进后退；离开有未保存内容的页面时由 guard 提示。
 * 不改动 hash，#launch 登录由 main.tsx 在渲染前处理。
 */
import { useEffect, useState } from 'react'

export const VIEWS = ['workspace', 'sources', 'review', 'orders', 'clients', 'payments', 'dashboard', 'notifications', 'settings'] as const
export type View = (typeof VIEWS)[number]

export const VIEW_META: Record<View, { label: string; short: string; icon: string; group: 1 | 2 | 0 }> = {
  workspace: { label: '今日工作台', short: '工作台', icon: 'radar', group: 0 },
  sources: { label: '采集中心', short: '采集', icon: 'antenna', group: 1 },
  review: { label: '候选审核', short: '审核', icon: 'review', group: 1 },
  orders: { label: '全部订单', short: '订单', icon: 'list', group: 1 },
  clients: { label: '客户管理', short: '客户', icon: 'people', group: 1 },
  payments: { label: '收支台账', short: '收支', icon: 'wallet', group: 1 },
  dashboard: { label: '经营总览', short: '总览', icon: 'chart', group: 1 },
  notifications: { label: '通知中心', short: '通知', icon: 'bell', group: 2 },
  settings: { label: '策略设置', short: '设置', icon: 'gear', group: 2 },
}

export interface Route { view: View; params: URLSearchParams }

/** 工作台自己的参数（批次）在其他页面之间保留，避免切回时丢失 */
const DESK_KEYS = ['batch']

function read(): Route {
  const p = new URLSearchParams(location.search)
  const v = p.get('view') as View | null
  return { view: v && (VIEWS as readonly string[]).includes(v) ? v : 'workspace', params: p }
}

type Guard = () => string | null
const guards = new Set<Guard>()
/** 注册离开提示；返回提示文本表示有未保存内容 */
export function addLeaveGuard(g: Guard) { guards.add(g); return () => { guards.delete(g) } }
export function pendingLeaveMessage(): string | null {
  for (const g of guards) { const m = g(); if (m) return m }
  return null
}

const subs = new Set<(r: Route) => void>()
let current = read()
function emit() { current = read(); subs.forEach((f) => f(current)) }

let lastSearch = location.search
addEventListener('popstate', () => {
  const msg = pendingLeaveMessage()
  if (msg && !confirm(msg)) { history.pushState(null, '', lastSearch || location.pathname); return }
  lastSearch = location.search
  emit()
})

/** 跳转到某个页面，params 为该页面自己的参数；replace 用于同页更新筛选 */
export function navigate(view: View, params: Record<string, string | number | boolean | null | undefined> = {}, opts: { replace?: boolean; force?: boolean } = {}) {
  if (!opts.force && view !== current.view) {
    const msg = pendingLeaveMessage()
    if (msg && !confirm(msg)) return false
  }
  const p = new URLSearchParams()
  const live = new URLSearchParams(location.search)
  for (const k of DESK_KEYS) { const v = live.get(k); if (v) p.set(k, v) }
  if (view !== 'workspace') p.set('view', view)
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') p.delete(k)
    else p.set(k, String(v))
  }
  const s = p.toString()
  const url = location.pathname + (s ? `?${s}` : '')
  if (url === location.pathname + location.search) return true
  history[opts.replace ? 'replaceState' : 'pushState'](null, '', url)
  lastSearch = location.search
  emit()
  return true
}

/** 同页更新查询参数（筛选、翻页），默认 replace，不污染历史 */
export function setParams(patch: Record<string, string | number | boolean | null | undefined>, push = false) {
  const obj: Record<string, string> = {}
  current.params.forEach((v, k) => { if (k !== 'view' && !DESK_KEYS.includes(k)) obj[k] = v })
  return navigate(current.view, { ...obj, ...patch }, { replace: !push, force: true })
}

export function useRoute(): Route {
  const [r, setR] = useState(current)
  useEffect(() => { const f = (x: Route) => setR(x); subs.add(f); setR(read()); return () => { subs.delete(f) } }, [])
  return r
}

export const getRoute = () => current

/** 读数字参数 */
export function num(p: URLSearchParams, k: string): number | undefined {
  const v = p.get(k)
  return v && /^\d+$/.test(v) ? Number(v) : undefined
}

addEventListener('beforeunload', (e) => { if (pendingLeaveMessage()) { e.preventDefault(); e.returnValue = '' } })
