/**
 * 来源与客户的名称字典（列表里显示名字用）。按需读取、页面间共享、写入后失效。
 * 一次读取全部页（上限 10 页），不会为每个订单单独请求。
 */
import { useEffect, useState } from 'react'
import { business, businessMode, listAll, type S } from './biz'

type Dict<T> = { items: T[]; byId: Map<number, T>; complete: boolean }
function makeCache<T extends { id: number }>(load: () => Promise<{ items: T[]; complete: boolean }>, topic: string) {
  let value: Dict<T> | null = null
  let pending: Promise<Dict<T>> | null = null
  let error: string | null = null
  const subs = new Set<() => void>()
  const fetchIt = () => {
    if (businessMode === 'unavailable') return Promise.resolve({ items: [], byId: new Map(), complete: false })
    pending ??= load().then((r) => { value = { ...r, byId: new Map(r.items.map((x) => [x.id, x])) }; error = null; return value }).catch((e) => { error = String(e?.message || e); throw e }).finally(() => { pending = null; subs.forEach((f) => f()) })
    return pending
  }
  addEventListener('biz:changed', (e) => { if ((e as CustomEvent<string[]>).detail.includes(topic)) { value = null; void fetchIt().catch(() => undefined) } })
  return function use() {
    const [, tick] = useState(0)
    useEffect(() => {
      const f = () => tick((n) => n + 1)
      subs.add(f)
      if (!value && !pending) void fetchIt().catch(() => undefined)
      return () => { subs.delete(f) }
    }, [])
    return { dict: value, error, reload: () => { value = null; void fetchIt().catch(() => undefined) } }
  }
}

export const useSources = makeCache<S['Source']>(() => listAll((page) => business.sources.list({ page })), 'sources')
export const useClients = makeCache<S['Client']>(() => listAll((page) => business.clients.list({ page, ordering: 'name' })), 'clients')
