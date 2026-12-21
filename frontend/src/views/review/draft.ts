/** 候选审核的本地草稿：按「批次 + 候选」保存于本浏览器，发布成功后清除。正式环境由 useReviewDrafts 同步，演示环境独立保存。 */
import { dec2, plainAmount, safeUrl, type S } from '@/lib/biz'

export interface Draft {
  name: string
  currency: string
  price: string
  fx: string
  hours: string
  cost: string
  clarity: 0 | 5 | 10 | 15
  open: boolean
  repeat: boolean
  funded: boolean
  quick: boolean
  proof: string
  risk: string
  message: string
  /** '' = 未知 */
  bids: string
  budget: string
  origin: 'manual' | 'model'
  savedAt: string
}

/** 发布时需要的候选原始信息（跨页勾选时保存，url 原样保留不裁剪） */
export interface CandRef { id: number; brief?: string; url: string; title: string; source: number; budget: string; bids: number | null; posted: string }

export interface RunLocal { sel: number[]; drafts: Record<number, Draft>; cands: Record<number, CandRef> }

const key = (run: number) => `radar.review.${run}`
export function loadLocal(run: number): RunLocal {
  try { const r = JSON.parse(localStorage.getItem(key(run)) || 'null'); if (r && Array.isArray(r.sel)) return r as RunLocal } catch { /* ignore */ }
  return { sel: [], drafts: {}, cands: {} }
}
export function saveLocal(run: number, v: RunLocal) {
  try { if (!v.sel.length && !Object.keys(v.drafts).length) localStorage.removeItem(key(run)); else localStorage.setItem(key(run), JSON.stringify(v)) } catch { /* ignore */ }
}
export const clearLocal = (run: number) => { try { localStorage.removeItem(key(run)) } catch { /* ignore */ } }

export const toRef = (c: S['Candidate']): CandRef => ({ id: c.id, brief: c.brief, url: c.url, title: c.title, source: c.source, budget: c.budget, bids: c.bids ?? null, posted: c.posted })

/** 手填起点：只带入候选原文里有的信息，其余留空由人工填写 */
export function blankDraft(c: CandRef, market?: string): Draft {
  return {
    name: c.title.slice(0, 240), currency: market === 'cn' ? 'CNY' : '', price: '', fx: market === 'cn' ? '1' : '', hours: '', cost: '0',
    clarity: 10, open: false, repeat: false, funded: false, quick: false, proof: '', risk: '', message: '',
    bids: c.bids == null ? '' : String(c.bids), budget: c.budget, origin: 'manual', savedAt: '',
  }
}

export function fromAnalysis(a: S['Analysis'], c: CandRef): Draft {
  return {
    name: a.name, currency: a.currency, price: String(a.price), fx: String(a.fx), hours: String(a.hours), cost: String(a.cost),
    clarity: a.clarity, open: a.open, repeat: !!a.repeat, funded: !!a.funded, quick: !!a.quick, proof: a.proof ?? '', risk: a.risk, message: a.message,
    bids: a.bids === undefined ? (c.bids == null ? '' : String(c.bids)) : a.bids == null ? '' : String(a.bids), budget: a.budget ?? c.budget, origin: 'model', savedAt: '',
  }
}

const n = (s: string) => (s.trim() === '' ? NaN : Number(s))

export function estimateRate(d: Draft): number | null {
  const p = n(d.price), fx = n(d.fx), h = n(d.hours), c = n(d.cost)
  if (![p, fx, h, c].every(Number.isFinite) || h <= 0) return null
  return Math.round((p * fx * 0.85 - c) / h)
}

/** 与后端一致的校验；返回 字段 → 错误 */
export function validate(d: Draft, c?: CandRef): Record<string, string> {
  const e: Record<string, string> = {}
  const p = n(d.price), fx = n(d.fx), h = n(d.hours), cost = n(d.cost)
  if (!d.name.trim()) e.name = '请填写项目名称'
  else if (d.name.length > 240) e.name = '最多 240 字'
  if (!/^[A-Z]{3}$/.test(d.currency)) e.currency = '三位大写币种，如 CNY、USD'
  if (p >= 10000000000) e.price = '报价最多 10 位整数'
  else if (!(p >= 0.01)) e.price = '报价至少 0.01'
  else if (!/^\d+(\.\d{1,2})?$/.test(d.price.trim())) e.price = '最多两位小数'
  if (!(fx >= 0.000001 && fx <= 1000)) e.fx = '每 1 原币折人民币，0.000001 至 1000'
  if (!(h >= 0.25 && h <= 10000)) e.hours = '0.25 至 10000 小时'
  if (!(cost >= 0)) e.cost = '人民币成本，不能为负'
  if (!e.price && !e.fx && !e.cost && !(p * fx * 0.85 > cost)) e.cost = '成本需低于扣 15% 费用后的收入'
  if (![0, 5, 10, 15].includes(d.clarity)) e.clarity = '只能是 0、5、10、15'
  if (!d.risk.trim()) e.risk = '请写明风险或需要确认的事项'
  if (!d.message.trim()) e.message = '请填写客户语言话术'
  else if (d.message.length > 6000) e.message = '最多 6000 字'
  else if (!e.price && !e.currency && !new RegExp('(?:^|[^\\p{L}\\p{N}_])' + d.currency + '\\s*' + plainAmount(d.price).replace('.', '\\.') + '(?:\\.0+)?(?!\\d|\\.\\d)', 'u').test(d.message.replaceAll(',', ''))) e.message = `话术中需包含「${d.currency} ${plainAmount(d.price)}」`
  if ((d.quick || d.funded) && !d.proof.trim()) e.proof = '勾选快款或已注资时必须填写付款证据'
  if (d.bids.trim() !== '' && !/^\d+$/.test(d.bids.trim())) e.bids = '非负整数，未知请留空'
  if (c && !safeUrl(c.url)) e.url = '原始链接不是 http(s) 地址'
  return e
}

export function toApproval(d: Draft, c: CandRef): S['ApprovalRequest'] {
  return {
    name: d.name.trim(), currency: d.currency, price: dec2(d.price), fx: Number(d.fx), hours: Number(d.hours), cost: Number(d.cost),
    clarity: d.clarity, open: d.open, repeat: d.repeat, funded: d.funded, quick: d.quick, proof: d.proof.trim(), risk: d.risk.trim(), message: d.message,
    bids: d.bids.trim() === '' ? null : Number(d.bids), budget: d.budget.trim() || undefined,
    // 两个标识始终取候选原记录，URL 不裁剪、不改参
    candidate: c.id, url: c.url,
  }
}

export const sameDraft = (a?: Draft, b?: Draft) => JSON.stringify({ ...a, savedAt: '' }) === JSON.stringify({ ...b, savedAt: '' })
