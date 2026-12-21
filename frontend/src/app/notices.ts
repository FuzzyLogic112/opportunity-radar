/**
 * 顶部铃铛的数据来源：
 * - 站内通知：演示模式读业务通知（8877）；正式环境用业务服务未读总数
 * - 本地临时提示：浏览器内产生，仅本次会话有效（ID 为 UUID）
 * 通知中心和铃铛共用这里的未读状态，单条已读后两处同步。
 */
import { useCallback, useEffect, useState } from 'react'
import { business, businessMode, errText, useBizChanged, type S, emitBiz } from '@/lib/biz'

export interface SiteNoticeFeed {
  items: S['Notice'][]
  unread: number
  error: string | null
  loading: boolean
  reload: () => void
  markRead: (id: number, read?: boolean) => Promise<void>
}

export function useBizNoticeFeed(): SiteNoticeFeed | null {
  const [items, setItems] = useState<S['Notice'][]>([])
  const [unread, setUnread] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const enabled = businessMode !== 'unavailable'
  const reload = useCallback(() => {
    if (!enabled) return
    setLoading(true)
    business.notifications.list({ read: false, ordering: '-created_at' })
      .then((r) => { setItems(r.results.slice(0, 8)); setUnread(r.count); setError(null) })
      .catch((e) => setError(errText(e)))
      .finally(() => setLoading(false))
  }, [enabled])
  useEffect(() => {
    if (!enabled) return
    reload()
    const t = setInterval(reload, 60_000)
    const f = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [enabled, reload])
  useBizChanged(['notifications', 'runs', 'settings'], reload)
  const markRead = useCallback(async (id: number, read = true) => {
    await business.notifications.update(id, { read })
    emitBiz('notifications')
  }, [])
  return enabled ? { items, unread, error, loading, reload, markRead } : null
}
