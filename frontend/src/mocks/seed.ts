/**
 * Mock 种子数据（与页面组件完全分离）。
 * 前 6 条来自 V2 的 demo/orders.json，其余为同结构扩展样例，用于演示分页、筛选与实时更新。
 */
import { scoreOrder } from '@/domain/scoring'
import type { LeadStatus, Order, SourceStatus } from '@/types/models'

interface Raw {
  id: number
  name: string
  title?: string
  site: string
  bids: number | null
  price: number
  currency: 'CNY' | 'USD' | 'EUR'
  hours: number
  days?: string
  cost?: number
  clarity?: number
  open?: boolean
  repeat?: boolean
  funded?: boolean
  quick?: boolean
  proof?: string
  status?: LeadStatus
  note?: string
  brief: string
  risk?: string
  spread?: [number, number]
  when?: string
}

const FX: Record<string, number> = { CNY: 1, USD: 7, EUR: 7.6 }

const RAW: Raw[] = [
  { id: 1, name: '每周销售数据汇总', site: '猪八戒', bids: 2, price: 380, currency: 'CNY', hours: 3, repeat: true, funded: true, quick: true, proof: '模拟条款：验收当天释放首款，账户可当日提现。', status: '已收藏', note: '确认样例后再报价', brief: '资料已整理好，希望两天内看到初稿，并保留可编辑文件。', spread: [-20, 50] },
  { id: 3, name: '新品发布会演示文稿', site: '一品威客', bids: 0, price: 980, currency: 'CNY', hours: 8, open: false, status: '已报价', brief: '资料已整理好，希望两天内看到初稿，并保留可编辑文件。', spread: [-20, 50] },
  { id: 2, name: '品牌手册排版', title: 'Brand guidelines layout', site: 'Guru', bids: 6, price: 160, currency: 'USD', hours: 6, brief: 'Materials are ready. Please send an editable version with a short handover note.', spread: [-20, 50] },
  { id: 4, name: '短片字幕与节奏调整', title: 'Edit a 60-second launch teaser', site: 'Upwork', bids: null, price: 95, currency: 'USD', hours: 3, status: '洽谈中', brief: 'Materials are ready. Please send an editable version with a short handover note.', spread: [-20, 50] },
  { id: 5, name: '多门店库存表合并与异常记录检查', site: '软件项目交易网', bids: 18, price: 600, currency: 'CNY', hours: 5, status: '已成交', brief: '资料已整理好，希望两天内看到初稿，并保留可编辑文件。', spread: [-20, 50] },
  { id: 6, name: 'WordPress 移动端导航修复', title: 'Mobile navigation fix', site: 'Freelancer', bids: 65, price: 80, currency: 'USD', hours: 4, brief: 'Materials are ready. Please send an editable version with a short handover note.', spread: [-20, 50] },
  { id: 7, name: 'Shopify 商品页转化优化', title: 'Improve Shopify product page conversion', site: 'Upwork', bids: 9, price: 220, currency: 'USD', hours: 7, clarity: 10, funded: true, proof: 'Milestone funded by client (escrow).', brief: 'We need a cleaner product page, faster images and a clearer CTA. Theme access will be provided.', when: '35 分钟前' },
  { id: 8, name: '小程序订单导出 Excel 功能', site: '猪八戒', bids: 4, price: 650, currency: 'CNY', hours: 6, repeat: true, brief: '已有后台接口，需要在小程序管理页增加按日期导出订单 Excel，支持筛选门店。', when: '1 小时前' },
  { id: 9, name: 'AI 客服知识库整理', site: '一品威客', bids: 12, price: 1200, currency: 'CNY', hours: 10, clarity: 10, brief: '把现有 200 条问答整理成结构化知识库，并配置到 Coze 智能体，需要测试报告。', when: '3 小时前' },
  { id: 10, name: '产品宣传短视频剪辑', title: 'Product promo video edit (30s, vertical)', site: 'Freelancer', bids: 23, price: 120, currency: 'USD', hours: 4, brief: 'Raw footage ready. Need 30s vertical cut for Reels with captions and music.', when: '4 小时前' },
  { id: 11, name: 'Python 爬虫数据清洗脚本', site: '软件项目交易网', bids: 7, price: 800, currency: 'CNY', hours: 6, funded: true, quick: true, proof: '平台托管已到位，验收后 24 小时内结算。', brief: '已有爬取数据 CSV，需写清洗脚本：去重、字段标准化、异常值标注，附使用说明。', when: '50 分钟前' },
  { id: 12, name: '落地页 Figma 转 HTML', title: 'Figma landing page to responsive HTML', site: 'PeoplePerHour', bids: 14, price: 180, currency: 'USD', hours: 8, brief: 'One landing page, Figma file ready, needs responsive HTML/CSS and basic animations.', when: '2 小时前' },
  { id: 13, name: '季度经营分析 PPT 美化', site: '猪八戒', bids: 1, price: 450, currency: 'CNY', hours: 4, quick: true, proof: '雇主已缴纳保证金，验收即付。', brief: '内容已写好 18 页，需要统一版式、图表重绘，保留可编辑 PPT。', status: '待评估', when: '20 分钟前' },
  { id: 14, name: 'Notion 工作区搭建', title: 'Set up a Notion workspace for a small agency', site: 'Upwork', bids: 31, price: 150, currency: 'USD', hours: 5, clarity: 10, brief: 'Need project tracker, client CRM and SOP wiki in Notion. Templates welcome.', when: '5 小时前' },
  { id: 15, name: '电商主图批量 AI 生成', site: '一品威客', bids: 3, price: 520, currency: 'CNY', hours: 4, repeat: true, brief: '50 个 SKU 白底图生成场景主图，风格统一，需提供可复用提示词。', when: '1 小时前' },
  { id: 16, name: '多语言字幕翻译校对', title: 'Proofread EN/ES subtitles for a tutorial series', site: 'Guru', bids: 5, price: 140, currency: 'USD', hours: 5, funded: true, proof: 'SafePay funded.', brief: '6 short tutorials, SRT files provided. Check timing and wording.', when: '6 小时前' },
  { id: 17, name: '企业官网 SEO 基础优化', site: '软件项目交易网', bids: 26, price: 1500, currency: 'CNY', hours: 12, clarity: 10, brief: '官网 30 页，需做标题描述、结构化数据、站点地图与速度优化，提交前后对比。', when: '7 小时前' },
  { id: 18, name: '直播带货脚本撰写', site: '猪八戒', bids: 15, price: 300, currency: 'CNY', hours: 3, brief: '护肤品 3 场直播脚本，每场 60 分钟，需要话术节奏和互动环节。', status: '已放弃', note: '预算太低且需求反复', when: '8 小时前' },
  { id: 19, name: 'Excel 自动化报表宏', title: 'Excel VBA monthly report automation', site: 'PeoplePerHour', bids: 2, price: 200, currency: 'EUR', hours: 6, funded: true, quick: true, proof: 'Invoice prepaid by buyer, funds cleared.', brief: 'Automate monthly sales report from 3 sheets into one dashboard with a button.', when: '45 分钟前' },
  { id: 20, name: '公众号排版与配图', site: '一品威客', bids: 8, price: 260, currency: 'CNY', hours: 2, brief: '每周 3 篇文章排版，含封面与内文配图，先试一篇。', status: '已回款', note: '已收款 260，客户想包月', when: '1 天前' },
  { id: 21, name: 'React 组件库文档站', title: 'Documentation site for a React component library', site: 'Upwork', bids: 11, price: 400, currency: 'USD', hours: 14, clarity: 10, brief: 'Set up Storybook/Docusaurus docs for 25 components with usage examples.', when: '9 小时前' },
  { id: 22, name: '课程海报系列设计', site: '猪八戒', bids: 6, price: 700, currency: 'CNY', hours: 7, funded: true, proof: '托管金额已到账。', brief: '8 张课程海报，统一视觉，提供源文件，周五前交付。', status: '洽谈中', note: '对方要求周五前，先发两版风格', when: '3 小时前' },
  { id: 23, name: '跨境店铺客服话术库', title: 'Customer service macros for an Etsy store', site: 'Freelancer', bids: 40, price: 60, currency: 'USD', hours: 3, brief: 'Write 30 friendly macros for shipping, returns and custom orders.', when: '10 小时前' },
  { id: 24, name: '数据看板 Power BI 搭建', site: '软件项目交易网', bids: null, price: 1800, currency: 'CNY', hours: 12, clarity: 10, funded: true, proof: '平台担保交易，阶段验收付款。', brief: '已有 ERP 导出数据，需搭建销售、库存、毛利三张看板并培训使用。', when: '2 小时前' },
]

const CN_MSG = (name: string, quote: string) => `您好，关于${name}，我可以先核对样例，再按确认的格式处理。报价 ${quote}，含一次修改，资料齐全后两天内交初稿。请问方便提供一份脱敏样例吗？`
const EN_MSG = (title: string, quote: string) => `Hi, I can help with your project “${title}”. My quote is ${quote} including one revision. I can deliver a first draft in two days. Could you share a sample?`

export function buildOrder(r: Raw, bidsOverride?: number | null): Order {
  const fx = FX[r.currency] ?? 1
  const bids = bidsOverride === undefined ? r.bids : bidsOverride
  const input = {
    site: r.site, bids, price: r.price, fx, hours: r.hours, cost: r.cost ?? 10, clarity: r.clarity ?? 15,
    open: r.open ?? true, repeat: r.repeat ?? false, funded: r.funded ?? false, quick: r.quick ?? false, proof: r.proof ?? '',
  }
  const s = scoreOrder(input)
  const quote = `${r.currency} ${r.price}`
  const [lo, hi] = r.spread ?? [-Math.round(r.price * 0.1), Math.round(r.price * 0.25)]
  const title = r.title ?? r.name
  const latin = r.currency !== 'CNY'
  return {
    id: r.id, name: r.name, title, url: `https://example.com/orders/${r.id}`, ...input, days: r.days ?? '2',
    currency: r.currency, quote, status: r.status ?? '待评估', note: r.note ?? '',
    risk: r.risk ?? '确认交付格式、验收时间和修改范围。', brief: `${title} • ${r.brief}`,
    budget: `${r.currency} ${r.price + lo} – ${r.price + hi}`, when: r.when ?? '2 小时前',
    message: latin ? EN_MSG(title, quote) : CN_MSG(r.name, quote),
    ...s, remindAt: null, updatedAt: null,
  }
}

export const SEED_RAW = RAW

export const SEED_SOURCES: SourceStatus[] = [
  { site: '猪八戒', candidates: 18, selected: 0, status: '已读取', ok: true },
  { site: 'Upwork', candidates: 24, selected: 0, status: '已读取', ok: true },
  { site: 'Guru', candidates: 12, selected: 0, status: '已读取', ok: true },
  { site: '一品威客', candidates: 15, selected: 0, status: '已读取', ok: true },
  { site: '软件项目交易网', candidates: 14, selected: 0, status: '已读取', ok: true },
  { site: 'Freelancer', candidates: 30, selected: 0, status: '已读取', ok: true },
  { site: 'PeoplePerHour', candidates: 9, selected: 0, status: '已读取', ok: true },
  { site: '示例平台', candidates: 0, selected: 0, status: '读取超时', ok: false },
]
