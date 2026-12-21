import type { Order, OrderPoint } from '@/types/models'

export const fmt = (n: number) => Number(n).toLocaleString('zh-CN')
export const market = (x: { currency: string }) => (x.currency === 'CNY' ? '国内' : '海外')
export const hasFast = (x: Pick<Order, 'quick' | 'proof'>) => !!(x.quick && x.proof)
export const bidsLabel = (x: { bids: number | null }) => (x.bids == null ? '未知' : String(x.bids))
export const bidsHint = (x: { bids: number | null }) =>
  x.bids == null ? '平台未公开投标数' : x.bids === 0 ? '未发现投标' : x.bids <= 10 ? '低竞争' : x.bids <= 30 ? '中等竞争' : '竞争激烈'
export const scoreColor = (v: number) => (v >= 75 ? 'var(--good)' : v >= 55 ? 'var(--accent)' : 'var(--muted)')
export const isLatin = (t?: string) => /^[\x00-\x7F“”‘’—–…·\s]+$/.test(t || '')
export const toPoint = (o: Order): OrderPoint => ({
  id: o.id, name: o.name, site: o.site, score: o.score, bids: o.bids, rate: o.rate,
  currency: o.currency, status: o.status, low: o.low, fast: hasFast(o),
})
export function relTime(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso).getTime()
  const diff = (Date.now() - d) / 1000
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  return new Date(iso).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
export function fmtStamp(stamp: string, compact = false) {
  const s = stamp.replace('T', ' ').slice(0, 16)
  return compact ? s.slice(5) : s
}
/** 将话术中的报价金额替换为新金额（如 "CNY 380" → "CNY 420"） */
export function replaceQuoteInMessage(msg: string, currency: string, oldPrice: number, newPrice: number) {
  const re = new RegExp(`${currency}\\s?${oldPrice}(?![\\d.])`, 'g')
  return re.test(msg) ? msg.replace(re, `${currency} ${newPrice}`) : msg
}
