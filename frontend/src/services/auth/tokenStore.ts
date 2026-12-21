import type { AuthSession } from '@/types/models'

/**
 * Token 存储：内存为主，sessionStorage 仅用于同标签页刷新后恢复。
 * 不使用 localStorage，不在代码里写死任何 Token。
 */
const KEY = 'radar.session'
let session: AuthSession | null = null
const listeners = new Set<(s: AuthSession | null) => void>()

try {
  const raw = sessionStorage.getItem(KEY)
  if (raw) session = JSON.parse(raw) as AuthSession
} catch { /* storage unavailable */ }

export const tokenStore = {
  get: () => session,
  access: () => session?.access ?? null,
  set(s: AuthSession | null) {
    session = s
    try { s ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY) } catch { /* ignore */ }
    listeners.forEach((l) => l(s))
  },
  subscribe(fn: (s: AuthSession | null) => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
}
