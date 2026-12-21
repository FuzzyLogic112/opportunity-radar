/**
 * 与后端 ranking.py 保持一致的评分算法。
 * 前端只用于「报价计算器」实时预估和 Mock 数据生成；正式分数以服务端为准。
 */
import type { ScoreParts } from '@/types/models'

export const PAY_RULES: Record<string, { base: number; note: string; link: string }> = {
  Freelancer: { base: 2, note: '首次提现处理前有 15 天等待，先确认里程碑已注资', link: 'https://www.freelancer.com/support/payments/15-day-delay-for-withdrawals?w=f' },
  猪八戒: { base: 3, note: '先查保证金状态，不足时可能延迟 15–90 天到账', link: 'https://rule.zbj.com/ruleshow-0?categoryId=278&pid=148' },
  Upwork: { base: 6, note: '固定价审核最长 14 天，释放后另有 5 天安全期', link: 'https://support.upwork.com/hc/en-us/articles/211063718-How-payments-for-milestones-and-fixed-price-contracts-work' },
  Guru: { base: 4, note: '核对 SafePay 是否已注资，提现时间待确认', link: 'https://www.guru.com/safepay/' },
  PeoplePerHour: { base: 2, note: '发票付款后仍有清算期，查账户可提现日', link: 'https://support.peopleperhour.com/hc/en-us/articles/205218327-How-long-does-it-take-for-my-payment-to-be-approved' },
}
export const DEFAULT_PAY = { base: 3, note: '回款周期未知，确认担保、验收和提现条件', link: '' }

export interface ScoreInput {
  site: string
  bids: number | null
  price: number
  fx: number
  hours: number
  cost: number
  clarity: number
  open: boolean
  repeat: boolean
  funded: boolean
  quick: boolean
  proof: string
}

export const PLATFORM_FEE = 0.15

export function hourlyRate(price: number, fx: number, cost: number, hours: number): number {
  if (!(price > 0 && fx > 0 && hours > 0)) return 0
  return Math.round((price * fx * (1 - PLATFORM_FEE) - cost) / hours)
}

export function scoreOrder(x: ScoreInput) {
  const b = x.bids
  const competition = b == null ? 10 : Math.round(35 / (1 + b / 12))
  const rule = PAY_RULES[x.site] ?? DEFAULT_PAY
  let payout = rule.base
  if (x.funded && x.proof) payout += 7
  if (x.quick && x.proof) payout += 6
  payout = Math.min(payout, 20)
  const speed = x.hours <= 3 ? 10 : x.hours <= 8 ? 7 : 3
  const fit = x.clarity + (x.open ? 5 : 0) + (x.repeat ? 5 : 0)
  const rate = hourlyRate(x.price, x.fx, x.cost, x.hours)
  const money = Math.max(0, Math.min(10, Math.round(rate / 18)))
  const parts: ScoreParts = [competition, fit, payout, speed, money]
  return {
    parts,
    score: parts.reduce((a, c) => a + c, 0),
    rate,
    pay: rule.note,
    rule: rule.link,
    low: b != null && b <= 10,
  }
}

/** 报价是否在估值可接受范围内（成本必须低于税后收入） */
export function validateQuote(price: number, fx: number, cost: number, hours: number): string | null {
  if (!(price > 0)) return '报价需大于 0'
  if (!(hours > 0)) return '工时需大于 0'
  if (cost < 0) return '额外成本不能为负'
  if (cost >= price * fx * (1 - PLATFORM_FEE)) return '额外成本已超过税后收入'
  return null
}
