/**
 * 浏览器内业务接口 Mock 传输层（供 GitHub Pages 在线演示与 npm run dev:mock 使用）。
 * 完全离线运行，不产生任何真实网络请求，所有数据均为虚构样例（example.org）。
 */
import type { components } from '@/services/business/schema'

type S = components['schemas']

const nowIso = (offsetMin = 0) => new Date(Date.now() - offsetMin * 60_000).toISOString()

interface DemoDb {
  sources: S['Source'][]
  runs: S['Run'][]
  candidates: S['Candidate'][]
  orders: S['OrderDTO'][]
  quotes: S['QuoteDTO'][]
  clients: S['Client'][]
  payments: S['Payment'][]
  activities: S['Activity'][]
  notifications: S['Notice'][]
  settings: S['ConfigDTO']
  providers: S['ModelState']
}

function createInitialDb(): DemoDb {
  const sources: S['Source'][] = [
    { id: 1, name: '猪八戒', market: 'cn', enabled: true, count: 18, last_check: nowIso(12), detail: '已读取 18 条公开需求', created_at: nowIso(1440), updated_at: nowIso(12) },
    { id: 2, name: '一品威客', market: 'cn', enabled: true, count: 15, last_check: nowIso(12), detail: '已读取 15 条公开需求', created_at: nowIso(1440), updated_at: nowIso(12) },
    { id: 3, name: '软件项目交易网', market: 'cn', enabled: true, count: 14, last_check: nowIso(12), detail: '已读取 14 条公开需求', created_at: nowIso(1440), updated_at: nowIso(12) },
    { id: 4, name: '码市', market: 'cn', enabled: true, count: 9, last_check: nowIso(12), detail: '已读取 9 条公开需求', created_at: nowIso(1440), updated_at: nowIso(12) },
    { id: 5, name: 'Upwork', market: 'intl', enabled: true, count: 24, last_check: nowIso(13), detail: '已读取 24 条公开需求', created_at: nowIso(1440), updated_at: nowIso(13) },
    { id: 6, name: 'PeoplePerHour', market: 'intl', enabled: true, count: 12, last_check: nowIso(13), detail: '已读取 12 条公开需求', created_at: nowIso(1440), updated_at: nowIso(13) },
    { id: 7, name: 'Guru', market: 'intl', enabled: true, count: 11, last_check: nowIso(13), detail: '已读取 11 条公开需求', created_at: nowIso(1440), updated_at: nowIso(13) },
    { id: 8, name: 'Freelancer', market: 'intl', enabled: false, count: 0, last_check: nowIso(60), detail: '示例停用状态（可在右侧开关启用）', created_at: nowIso(1440), updated_at: nowIso(60) },
  ]

  const runs: S['Run'][] = [
    {
      id: 8,
      key: 'demo-review-batch',
      status: 'review',
      sources: {
        猪八戒: [18, '已读取'],
        一品威客: [15, '已读取'],
        软件项目交易网: [14, '已读取'],
        Upwork: [24, '已读取'],
        PeoplePerHour: [12, '已读取'],
      },
      errors: [],
      created_at: nowIso(35),
      updated_at: nowIso(12),
      finished_at: nowIso(12),
    },
    {
      id: 7,
      key: 'demo-published-batch',
      status: 'published',
      sources: {
        猪八戒: [16, '已读取'],
        一品威客: [12, '已读取'],
        软件项目交易网: [11, '已读取'],
        Upwork: [20, '已读取'],
        Guru: [10, '已读取'],
      },
      errors: [],
      created_at: nowIso(1480),
      updated_at: nowIso(1440),
      finished_at: nowIso(1440),
    },
  ]

  const candidates: S['Candidate'][] = [
    {
      id: 101,
      run: 8,
      source: 1,
      title: '企业年度总结商业 PPT 精修（28 页，含图表重绘）',
      url: 'https://example.org/demo/candidates/101',
      bids: 2,
      brief: '已有 Word 文稿与原始数据表，需统一深蓝科技风版式、重绘 6 张核心图表，2 天内出初稿。',
      budget: 'CNY 600–900',
      posted: '35 分钟前',
      created_at: nowIso(30),
      updated_at: nowIso(30),
    },
    {
      id: 102,
      run: 8,
      source: 2,
      title: '新品发布会 90 秒短视频剪辑 + 字幕调色',
      url: 'https://example.org/demo/candidates/102',
      bids: 4,
      brief: '提供 4K 实拍素材与口播稿，需要节奏剪辑、动态字幕、基础调色和 9:16 竖屏适配。',
      budget: 'CNY 500–800',
      posted: '1 小时前',
      created_at: nowIso(30),
      updated_at: nowIso(30),
    },
    {
      id: 103,
      run: 8,
      source: 3,
      title: '多门店月度销售 Excel 自动汇总与异常高亮脚本',
      url: 'https://example.org/demo/candidates/103',
      bids: 3,
      brief: '每月 12 张分表格式略有差异，需 Python/VBA 一键清洗合并并生成透视汇总报表。',
      budget: 'CNY 800–1200',
      posted: '2 小时前',
      created_at: nowIso(30),
      updated_at: nowIso(30),
    },
    {
      id: 104,
      run: 8,
      source: 6,
      title: 'SaaS Product Demo 60s Cut & Subtitles (EN)',
      url: 'https://example.org/demo/candidates/104',
      bids: 5,
      brief: 'Clean screen recordings provided. Need crisp pacing, zoom callouts, light color grade and SRT captions.',
      budget: 'USD 150–220',
      posted: '3 小时前',
      created_at: nowIso(30),
      updated_at: nowIso(30),
    },
    {
      id: 105,
      run: 8,
      source: 1,
      title: '政府投标标书 Word 规范排版与目录页眉自动化',
      url: 'https://example.org/demo/candidates/105',
      bids: null,
      brief: '约 110 页技术方案文档，需统一样式层级、自动图表题注、奇偶页眉与打印 PDF 校验。',
      budget: 'CNY 500–700',
      posted: '4 小时前',
      created_at: nowIso(30),
      updated_at: nowIso(30),
    },
  ]

  const clients: S['Client'][] = [
    { id: 1, name: '星辰智造市场部（示例）', contact: 'marketing@example.org', note: '偏好简洁商务 PPT 风格，按节点确认快。', follow_at: nowIso(-240), reminded: false, created_at: nowIso(7200), updated_at: nowIso(180) },
    { id: 2, name: '北辰电商运营团队（示例）', contact: 'ops@example.org', note: '每月有固定数据汇总与主图/短视频剪辑需求。', follow_at: nowIso(-1440), reminded: false, created_at: nowIso(14400), updated_at: nowIso(600) },
    { id: 3, name: 'Nova Labs Studio (Demo)', contact: 'producer@example.org', note: '海外产品演示视频合作方，沟通清晰，里程碑托管。', follow_at: null, reminded: false, created_at: nowIso(10000), updated_at: nowIso(900) },
  ]

  const orders: S['OrderDTO'][] = [
    {
      id: 11,
      source: 1,
      client: 1,
      url: 'https://example.org/demo/orders/11',
      name: '季度经营分析 PPT 精修（24 页）',
      status: '已回款',
      note: '已交付定稿，客户认可图表规范，约下季度继续合作。',
      score: 88,
      bids: 2,
      quick: true,
      hourly_cny: 138,
      hours: 4.5,
      contract_cny: '750.00',
      created_at: nowIso(4320),
      updated_at: nowIso(240),
      latest: {
        name: '季度经营分析 PPT 精修（24 页）',
        title: '季度经营分析 PPT 精修（24 页）',
        site: '猪八戒',
        url: 'https://example.org/demo/orders/11',
        brief: '已有完整大纲和 Excel 数据，重做版式与核心指标图表。',
        when: '3 天前',
        budget: 'CNY 700–900',
        bids: 2,
        hours: 4.5,
        price: 750,
        currency: 'CNY',
        fx: 1,
        cost: 15,
        quote: 'CNY 750',
        rate: 138,
        quick: true,
        proof: '示例记录：托管全额赏金，验收当日放款',
        open: true,
        funded: true,
        repeat: true,
        pay: '先查保证金与赏金托管状态，验收后按平台规则结算',
        rule: '',
        message: '您好，24 页经营分析 PPT 精修报价 CNY 750（含 2 轮修改，48 小时交初稿）。可先免费试做 1 页风格样页确认版式，满意后托管开工。请问原始稿件和参考色系是否已齐备？',
        risk: '确认最终页数上限与图表原始数据口径',
        parts: [30, 25, 16, 10, 7],
        low: true,
      },
    },
    {
      id: 12,
      source: 2,
      client: 2,
      url: 'https://example.org/demo/orders/12',
      name: '品牌宣传 60 秒短视频剪辑与调色',
      status: '已成交',
      note: '首版粗剪已确认，正在精修字幕与 BGM 混音。',
      score: 82,
      bids: 3,
      quick: true,
      hourly_cny: 125,
      hours: 4,
      contract_cny: '600.00',
      created_at: nowIso(2880),
      updated_at: nowIso(120),
      latest: {
        name: '品牌宣传 60 秒短视频剪辑与调色',
        title: '品牌宣传 60 秒短视频剪辑与调色',
        site: '一品威客',
        url: 'https://example.org/demo/orders/12',
        brief: '产品展厅实拍素材剪辑、节奏卡点、中文字幕与基础调色。',
        when: '2 天前',
        budget: 'CNY 500–700',
        bids: 3,
        hours: 4,
        price: 600,
        currency: 'CNY',
        fx: 1,
        cost: 10,
        quote: 'CNY 600',
        rate: 125,
        quick: true,
        proof: '示例记录：已托管赏金，验收后 24 小时释放',
        open: true,
        funded: true,
        repeat: true,
        pay: '确认赏金托管状态与验收节点后再开工',
        rule: '',
        message: '您好，60 秒品牌宣传片剪辑+字幕调色报价 CNY 600，2 天交付初剪，含 2 次精修。可先出 10 秒风格样段确认节奏与字幕样式，平台托管后正式开工。请问素材总时长大约多少分钟？',
        risk: '开工前锁定配乐风格与横竖屏输出比例',
        parts: [28, 22, 16, 10, 6],
        low: true,
      },
    },
    {
      id: 13,
      source: 5,
      client: 3,
      url: 'https://example.org/demo/orders/13',
      name: 'B2B Product Walkthrough Video & Captions',
      status: '洽谈中',
      note: '对方已看 15 秒样段，正在确认里程碑托管金额。',
      score: 79,
      bids: 4,
      quick: false,
      hourly_cny: 218,
      hours: 5,
      contract_cny: '1300.00',
      created_at: nowIso(1500),
      updated_at: nowIso(60),
      latest: {
        name: 'B2B Product Walkthrough Video & Captions',
        title: 'B2B Product Walkthrough Video & Captions',
        site: 'Upwork',
        url: 'https://example.org/demo/orders/13',
        brief: '90-second SaaS walkthrough edit with clean zoom callouts and burned-in captions.',
        when: '1 天前',
        budget: 'USD 150–200',
        bids: 4,
        hours: 5,
        price: 185,
        currency: 'USD',
        fx: 7.1,
        cost: 25,
        quote: 'USD 185',
        rate: 218,
        quick: false,
        proof: '',
        open: true,
        funded: true,
        repeat: false,
        pay: '固定价里程碑审核与提现存在清算期，开工前确认托管已注资',
        rule: '',
        message: 'Hi, I can deliver the 90s walkthrough edit with zoom callouts and clean captions for USD 185 (2 revision rounds, 48h first cut). Happy to share a 10-second sample cut first once we align on pacing. Could you confirm target aspect ratio and brand font?',
        risk: '核实 Upwork 里程碑已注资，留意 5 天安全清算期',
        parts: [26, 22, 11, 10, 10],
        low: true,
      },
    },
    {
      id: 14,
      source: 3,
      client: 2,
      url: 'https://example.org/demo/orders/14',
      name: '多平台订单 Excel 清洗与自动对账脚本',
      status: '已报价',
      note: '已发送脱敏样表测试结果，等待客户反馈。',
      score: 76,
      bids: 5,
      quick: false,
      hourly_cny: 132,
      hours: 5,
      contract_cny: '800.00',
      created_at: nowIso(1200),
      updated_at: nowIso(90),
      latest: {
        name: '多平台订单 Excel 清洗与自动对账脚本',
        title: '多平台订单 Excel 清洗与自动对账脚本',
        site: '软件项目交易网',
        url: 'https://example.org/demo/orders/14',
        brief: '合并三平台导出报表，按单号核对退款与手续费差异并输出汇总。',
        when: '今天',
        budget: 'CNY 600–1000',
        bids: 5,
        hours: 5,
        price: 800,
        currency: 'CNY',
        fx: 1,
        cost: 20,
        quote: 'CNY 800',
        rate: 132,
        quick: false,
        proof: '',
        open: true,
        funded: false,
        repeat: true,
        pay: '回款周期未知，先确认担保托管与验收标准',
        rule: '',
        message: '您好，多平台对账自动化脚本报价 CNY 800（含使用说明与 1 周内字段适配维护，3 天交付）。可先用 10 行脱敏样本免费跑出结果确认口径，平台担保托管后正式交付。请问目前涉及哪几个平台的导出模板？',
        risk: '确认脱敏样表与字段变更范围，不接收真实客户隐私原表',
        parts: [25, 22, 11, 10, 8],
        low: true,
      },
    },
    {
      id: 15,
      source: 1,
      client: null,
      url: 'https://example.org/demo/orders/15',
      name: '招商加盟画册 20 页排版与印刷 PDF 校验',
      status: '已收藏',
      note: '低竞争短单，待确认文案定稿时间。',
      score: 74,
      bids: 2,
      quick: false,
      hourly_cny: 112,
      hours: 5,
      contract_cny: '0.00',
      created_at: nowIso(600),
      updated_at: nowIso(300),
      latest: {
        name: '招商加盟画册 20 页排版与印刷 PDF 校验',
        title: '招商加盟画册 20 页排版与印刷 PDF 校验',
        site: '猪八戒',
        url: 'https://example.org/demo/orders/15',
        brief: '已有文字和产品图，需统一版式并输出 CMYK 3mm 出血印刷稿。',
        when: '今天',
        budget: 'CNY 500–800',
        bids: 2,
        hours: 5,
        price: 680,
        currency: 'CNY',
        fx: 1,
        cost: 15,
        quote: 'CNY 680',
        rate: 112,
        quick: false,
        proof: '',
        open: true,
        funded: false,
        repeat: false,
        pay: '先确认是否已托管赏金及验收时间',
        rule: '',
        message: '您好，20 页画册排版+印刷级 PDF 输出报价 CNY 680（含 2 轮版式修改，3 天出初稿）。可先免费做 2 页内页风格样稿，满意后平台托管开工。请问产品高清原图和文字稿是否已定稿？',
        risk: '确认字体商用授权与印刷厂出血规范',
        parts: [30, 18, 9, 10, 7],
        low: true,
      },
    },
    {
      id: 16,
      source: 7,
      client: null,
      url: 'https://example.org/demo/orders/16',
      name: 'Investor Pitch Deck Redesign (16 Slides)',
      status: '待评估',
      note: '',
      score: 71,
      bids: 6,
      quick: false,
      hourly_cny: 196,
      hours: 4.5,
      contract_cny: '0.00',
      created_at: nowIso(240),
      updated_at: nowIso(240),
      latest: {
        name: 'Investor Pitch Deck Redesign (16 Slides)',
        title: 'Investor Pitch Deck Redesign (16 Slides)',
        site: 'Guru',
        url: 'https://example.org/demo/orders/16',
        brief: 'Clean minimal redesign of an existing 16-slide SaaS seed deck in PowerPoint.',
        when: '4 小时前',
        budget: 'USD 120–180',
        bids: 6,
        hours: 4.5,
        price: 150,
        currency: 'USD',
        fx: 7.1,
        cost: 20,
        quote: 'USD 150',
        rate: 196,
        quick: false,
        proof: '',
        open: true,
        funded: false,
        repeat: false,
        pay: '核对 SafePay 是否已注资，确认提现通道与周期',
        rule: '',
        message: 'Hi, I can redesign your 16-slide pitch deck in native editable PPTX for USD 150 (2 revision rounds, 48h delivery). I can provide 1 redesigned sample slide first so you can verify the direction before funding SafePay. Do you have existing brand guidelines?',
        risk: '开工前确认 SafePay 托管状态',
        parts: [22, 20, 9, 10, 10],
        low: true,
      },
    },
  ]

  const quotes: S['QuoteDTO'][] = orders.map((o, idx) => ({
    id: 201 + idx,
    order: o.id,
    run: 7,
    currency: o.latest.currency,
    price: Number(o.latest.price).toFixed(2),
    message: o.latest.message,
    snapshot: o.latest as unknown as Record<string, unknown>,
    created_at: o.created_at,
    updated_at: o.updated_at,
  }))

  const payments: S['Payment'][] = [
    { id: 1, order: 11, kind: 'income', amount_cny: '750.00', occurred_at: nowIso(300), note: '全款到账（示例）', created_at: nowIso(300), updated_at: nowIso(300) },
    { id: 2, order: 11, kind: 'fee', amount_cny: '37.50', occurred_at: nowIso(295), note: '平台服务费（示例）', created_at: nowIso(295), updated_at: nowIso(295) },
    { id: 3, order: 11, kind: 'ai', amount_cny: '12.00', occurred_at: nowIso(290), note: '辅助排版工具消耗（示例）', created_at: nowIso(290), updated_at: nowIso(290) },
    { id: 4, order: 12, kind: 'income', amount_cny: '300.00', occurred_at: nowIso(1600), note: '首期托管释放 50%（示例）', created_at: nowIso(1600), updated_at: nowIso(1600) },
    { id: 5, order: 12, kind: 'fee', amount_cny: '15.00', occurred_at: nowIso(1595), note: '平台服务费（示例）', created_at: nowIso(1595), updated_at: nowIso(1595) },
    { id: 6, order: 12, kind: 'cost', amount_cny: '28.00', occurred_at: nowIso(1590), note: '正版商用配乐素材（示例）', created_at: nowIso(1590), updated_at: nowIso(1590) },
  ]

  const activities: S['Activity'][] = [
    { id: 1, order: 11, body: '已成交 → 已回款（收到全额托管放款 CNY 750）', created_at: nowIso(300), updated_at: nowIso(300) },
    { id: 2, order: 12, body: '洽谈中 → 已成交（确认合同额 CNY 600，首期 50% 已到账）', created_at: nowIso(1600), updated_at: nowIso(1600) },
    { id: 3, order: 13, body: '发送 10 秒风格样段，客户反馈满意，等待里程碑注资。', created_at: nowIso(90), updated_at: nowIso(90) },
  ]

  const notifications: S['Notice'][] = [
    { id: 1, body: '批次 #8 采集完成：5 条高匹配候选待审核（Mock 演示数据）', read: false, created_at: nowIso(12), updated_at: nowIso(12) },
    { id: 2, body: '订单「季度经营分析 PPT 精修（24 页）」已登记实收 ¥750.00', read: false, created_at: nowIso(300), updated_at: nowIso(300) },
    { id: 3, body: '批次 #7 已发布 6 份审核报价至内部订单库', read: true, created_at: nowIso(1440), updated_at: nowIso(1440) },
  ]

  const settings: S['ConfigDTO'] = {
    id: 1,
    weights: [35, 25, 20, 10, 10],
    keywords: 'PPT 精修, 企业画册, Word 排版, 短视频剪辑, 字幕调色, Excel 清洗',
    exclude: '刷单, 代考, 先垫资, 免费试稿全套',
    scheduled: true,
    provider: 'local',
    notify: true,
    created_at: nowIso(14400),
    updated_at: nowIso(60),
  }

  const providers: S['ModelState'] = {
    provider: 'local',
    configured: { codex: true, local: true, openai: false, gemini: false },
  }

  return { sources, runs, candidates, orders, quotes, clients, payments, activities, notifications, settings, providers }
}

const db = createInitialDb()
const seenIdem = new Map<string, unknown>()
let nextAutoId = 500

function jsonResp(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function paginate<T>(rows: T[], page: number, pageSize = 30) {
  const start = (page - 1) * pageSize
  const slice = rows.slice(start, start + pageSize)
  return {
    count: rows.length,
    next: start + pageSize < rows.length ? `?page=${page + 1}` : null,
    previous: page > 1 ? `?page=${page - 1}` : null,
    results: slice,
  }
}

function sortRows<T extends Record<string, unknown>>(rows: T[], ordering: string | null): T[] {
  if (!ordering) return rows
  const desc = ordering.startsWith('-')
  const field = desc ? ordering.slice(1) : ordering
  return rows.slice().sort((a, b) => {
    const av = a[field]
    const bv = b[field]
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    const cmp = typeof av === 'number' && typeof bv === 'number'
      ? av - bv
      : String(av).localeCompare(String(bv), undefined, { numeric: true })
    return desc ? -cmp : cmp
  })
}

function computeDashboard() {
  const stages: Record<string, number> = {}
  let low = 0
  let quick = 0
  let won = 0
  let pipeline = 0
  for (const o of db.orders) {
    stages[o.status || '待评估'] = (stages[o.status || '待评估'] || 0) + 1
    if (o.bids != null && o.bids <= 10) low++
    if (o.quick) quick++
    if (o.status === '已成交' || o.status === '已回款') won++
    if (o.status === '已报价' || o.status === '洽谈中') {
      pipeline += Number(o.latest.price || 0) * Number(o.latest.fx || 1)
    }
  }
  const sourceById = new Map(db.sources.map((s) => [s.id, s.name]))
  const orderById = new Map(db.orders.map((o) => [o.id, o]))
  let income = 0
  let expenses = 0
  const bySource: Record<string, number> = {}
  const byMonth: Record<string, number> = {}
  const paidByOrder = new Map<number, number>()

  for (const p of db.payments) {
    const amt = Number(p.amount_cny || 0)
    const signed = p.kind === 'income' ? amt : -amt
    if (p.kind === 'income') income += amt
    else if (p.kind === 'refund') income -= amt
    else expenses += amt

    if (p.kind === 'income' || p.kind === 'refund') {
      paidByOrder.set(p.order, (paidByOrder.get(p.order) || 0) + signed)
    }
    const ord = orderById.get(p.order)
    const sName = ord ? (sourceById.get(ord.source) || `来源 #${ord.source}`) : '其他'
    bySource[sName] = Number(((bySource[sName] || 0) + signed).toFixed(2))
    const ym = String(p.occurred_at || nowIso()).slice(0, 7)
    byMonth[ym] = Number(((byMonth[ym] || 0) + signed).toFixed(2))
  }

  let outstanding = 0
  for (const o of db.orders) {
    const contract = Number(o.contract_cny || 0)
    if (contract > 0 && (o.status === '已成交' || o.status === '已回款')) {
      outstanding += Math.max(0, contract - (paidByOrder.get(o.id) || 0))
    }
  }

  return {
    orders: db.orders.length,
    low,
    quick,
    won,
    conversion: db.orders.length ? won / db.orders.length : 0,
    stages,
    income: Number(income.toFixed(2)),
    expenses: Number(expenses.toFixed(2)),
    profit: Number((income - expenses).toFixed(2)),
    outstanding: Number(outstanding.toFixed(2)),
    pipeline: Number(pipeline.toFixed(2)),
    by_source: bySource,
    by_month: byMonth,
  }
}

function buildAnalysis(cand: S['Candidate']) {
  const src = db.sources.find((s) => s.id === cand.source)
  const intl = src?.market === 'intl'
  const currency = intl ? 'USD' : 'CNY'
  const fx = intl ? 7.1 : 1
  const price = intl ? 160 : 680
  const hours = 4.5
  const cost = intl ? 20 : 15
  return {
    candidate: cand.id,
    url: cand.url,
    name: cand.title,
    currency,
    price: price.toFixed(2),
    fx,
    hours,
    cost,
    clarity: 15,
    open: true,
    repeat: false,
    funded: false,
    quick: false,
    proof: '',
    bids: cand.bids,
    budget: cand.budget,
    risk: '示例草稿：请先核对原始需求、托管状态与交付范围，确认无隐性返工风险。',
    message: intl
      ? `Hi, I can deliver "${cand.title}" for ${currency} ${price} (2 revision rounds, 48h first draft). Happy to share a short sample first before milestone funding. Could you share the source assets and deadline?`
      : `您好，关于「${cand.title}」，报价 ${currency} ${price}（含 2 轮修改，2 天内交付初稿）。可先免费提供 1 页风格样页或 10 秒样段确认方向，平台托管后正式开工。请问参考资料和最终截止时间方便同步一下吗？`,
  }
}

export const mockBusinessFetch: typeof fetch = async (input, init) => {
  const method = (init?.method || 'GET').toUpperCase()
  const url = new URL(input instanceof Request ? input.url : String(input), location.origin)
  const parts = url.pathname.replace(/^\/api\/v3\//, '').replace(/\/$/, '').split('/').filter(Boolean)
  const [resource, seg1, seg2] = parts
  const rawBody = typeof init?.body === 'string' ? init.body : ''
  const body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {}
  const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1)
  const ordering = url.searchParams.get('ordering')

  // Short delay for natural UI feel without slowing down interactive switching
  await new Promise((r) => setTimeout(r, 40))

  if (resource === 'dashboard') return jsonResp(computeDashboard())
  if (resource === 'providers') return jsonResp(db.providers)
  if (resource === 'ws-ticket') return jsonResp({ ticket: `mock-ticket-${Date.now()}` })

  if (resource === 'settings') {
    if (method === 'PATCH') {
      Object.assign(db.settings, body, { updated_at: nowIso() })
    }
    return jsonResp(db.settings)
  }

  if (resource === 'sources') {
    if (seg1) {
      const item = db.sources.find((x) => x.id === Number(seg1))
      if (!item) return jsonResp({ detail: 'Not found' }, 404)
      if (method === 'PATCH') Object.assign(item, body, { updated_at: nowIso() })
      return jsonResp(item)
    }
    let rows = db.sources.slice()
    const market = url.searchParams.get('market')
    const enabled = url.searchParams.get('enabled')
    if (market) rows = rows.filter((x) => x.market === market)
    if (enabled === 'true' || enabled === 'false') rows = rows.filter((x) => String(x.enabled) === enabled)
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering) as unknown as S['Source'][], page))
  }

  if (resource === 'runs') {
    if (seg1 === 'collect' && method === 'POST') {
      const id = Math.max(0, ...db.runs.map((r) => r.id)) + 1
      const enabledSources = db.sources.filter((s) => s.enabled)
      const summary: Record<string, [number, string]> = {}
      for (const s of enabledSources) summary[s.name] = [1, '已读取']
      const run: S['Run'] = {
        id,
        key: `demo-manual-${id}`,
        status: 'review',
        sources: summary,
        errors: [],
        created_at: nowIso(),
        updated_at: nowIso(),
        finished_at: nowIso(),
      }
      db.runs.unshift(run)
      enabledSources.slice(0, 3).forEach((s, idx) => {
        db.candidates.unshift({
          id: ++nextAutoId,
          run: id,
          source: s.id,
          title: `${s.name} 示例新增需求 #${id}-${idx + 1}`,
          url: `https://example.org/demo/runs/${id}/cand-${idx + 1}`,
          bids: idx + 1,
          brief: '手动触发模拟采集生成的公开需求样例（Mock 模式，不访问外网）。',
          budget: s.market === 'intl' ? 'USD 140–200' : 'CNY 500–800',
          posted: '刚刚',
          created_at: nowIso(),
          updated_at: nowIso(),
        })
      })
      db.notifications.unshift({
        id: ++nextAutoId,
        body: `手动采集批次 #${id} 已完成（模拟模式，进入待复核）`,
        read: false,
        created_at: nowIso(),
        updated_at: nowIso(),
      })
      return jsonResp(run, 202)
    }
    if (seg1 && seg2 === 'publish' && method === 'POST') {
      const run = db.runs.find((r) => r.id === Number(seg1))
      if (!run) return jsonResp({ detail: 'Not found' }, 404)
      const items = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : []
      for (const item of items) {
        const cand = db.candidates.find((c) => c.id === Number(item.candidate))
        const src = db.sources.find((s) => s.id === (cand?.source ?? 1))
        const price = Number(item.price || 0)
        const fx = Number(item.fx || 1)
        const hours = Math.max(0.5, Number(item.hours || 3))
        const cost = Number(item.cost || 0)
        const rate = Math.round((price * fx * 0.85 - cost) / hours)
        const orderId = ++nextAutoId
        const latest: S['Snapshot'] = {
          name: String(item.name || cand?.title || '未命名订单'),
          title: String(item.name || cand?.title || '未命名订单'),
          site: src?.name || '示例平台',
          url: String(item.url || cand?.url || 'https://example.org/demo/order'),
          brief: cand?.brief || '',
          when: '刚刚',
          budget: String(item.budget || cand?.budget || ''),
          bids: typeof item.bids === 'number' ? item.bids : cand?.bids ?? null,
          hours,
          price,
          currency: String(item.currency || 'CNY'),
          fx,
          cost,
          quote: `${item.currency || 'CNY'} ${price}`,
          rate,
          quick: Boolean(item.quick),
          proof: String(item.proof || ''),
          open: item.open !== false,
          funded: Boolean(item.funded),
          repeat: Boolean(item.repeat),
          pay: '请核对平台托管状态与验收条件',
          rule: '',
          message: String(item.message || ''),
          risk: String(item.risk || ''),
          parts: [28, 20, 12, 10, 8],
          low: (typeof item.bids === 'number' ? item.bids : cand?.bids ?? 99) <= 10,
        }
        db.orders.unshift({
          id: orderId,
          source: cand?.source ?? 1,
          client: null,
          url: latest.url,
          name: latest.name,
          status: '待评估',
          note: '',
          score: 78,
          bids: latest.bids,
          quick: latest.quick,
          hourly_cny: rate,
          hours,
          contract_cny: '0.00',
          created_at: nowIso(),
          updated_at: nowIso(),
          latest,
        })
      }
      Object.assign(run, { status: 'published', updated_at: nowIso() })
      db.notifications.unshift({
        id: ++nextAutoId,
        body: `批次 #${run.id} 已发布 ${items.length} 条精选报价至内部订单库`,
        read: false,
        created_at: nowIso(),
        updated_at: nowIso(),
      })
      return jsonResp(run)
    }
    if (seg1 && seg2 === 'draft') {
      return jsonResp({ run: Number(seg1), revision: 1, entries: [], updated_at: nowIso() })
    }
    if (seg1) {
      const run = db.runs.find((r) => r.id === Number(seg1))
      return run ? jsonResp(run) : jsonResp({ detail: 'Not found' }, 404)
    }
    return jsonResp(paginate(sortRows(db.runs as unknown as Record<string, unknown>[], ordering || '-id') as unknown as S['Run'][], page))
  }

  if (resource === 'candidates') {
    if (seg1 && seg2 === 'analyze' && method === 'POST') {
      const cand = db.candidates.find((c) => c.id === Number(seg1))
      return cand ? jsonResp(buildAnalysis(cand)) : jsonResp({ detail: 'Not found' }, 404)
    }
    if (seg1) {
      const cand = db.candidates.find((c) => c.id === Number(seg1))
      return cand ? jsonResp(cand) : jsonResp({ detail: 'Not found' }, 404)
    }
    let rows = db.candidates.slice()
    const run = url.searchParams.get('run')
    const source = url.searchParams.get('source')
    const search = (url.searchParams.get('search') || '').trim().toLowerCase()
    if (run) rows = rows.filter((x) => x.run === Number(run))
    if (source) rows = rows.filter((x) => x.source === Number(source))
    if (search) rows = rows.filter((x) => `${x.title} ${x.brief} ${x.budget}`.toLowerCase().includes(search))
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering) as unknown as S['Candidate'][], page))
  }

  if (resource === 'orders') {
    if (seg1) {
      const ord = db.orders.find((o) => o.id === Number(seg1))
      if (!ord) return jsonResp({ detail: 'Not found' }, 404)
      if (method === 'PATCH') {
        const prevStatus = ord.status
        Object.assign(ord, body, { updated_at: nowIso() })
        if (body.status && body.status !== prevStatus) {
          db.activities.unshift({
            id: ++nextAutoId,
            order: ord.id,
            body: `${prevStatus} → ${String(body.status)}`,
            created_at: nowIso(),
            updated_at: nowIso(),
          })
        }
      }
      return jsonResp(ord)
    }
    let rows = db.orders.slice()
    const sourceMap = new Map(db.sources.map((s) => [s.id, s.market]))
    const search = (url.searchParams.get('search') || '').trim().toLowerCase()
    const market = url.searchParams.get('market')
    const source = url.searchParams.get('source')
    const client = url.searchParams.get('client')
    const status = url.searchParams.get('status')
    const minScore = url.searchParams.get('min_score')
    const maxBids = url.searchParams.get('max_bids')
    const quick = url.searchParams.get('quick')
    if (search) rows = rows.filter((x) => `${x.name} ${x.note} ${x.latest.site} ${x.latest.brief}`.toLowerCase().includes(search))
    if (market) rows = rows.filter((x) => sourceMap.get(x.source) === market)
    if (source) rows = rows.filter((x) => x.source === Number(source))
    if (client) rows = rows.filter((x) => x.client === Number(client))
    if (status) rows = rows.filter((x) => x.status === status)
    if (minScore) rows = rows.filter((x) => x.score >= Number(minScore))
    if (maxBids != null && maxBids !== '') rows = rows.filter((x) => x.bids != null && x.bids <= Number(maxBids))
    if (quick === 'true' || quick === 'false') rows = rows.filter((x) => String(x.quick) === quick)
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || '-score') as unknown as S['OrderDTO'][], page))
  }

  if (resource === 'quotes') {
    if (method === 'POST') {
      const q: S['QuoteDTO'] = {
        id: ++nextAutoId,
        order: Number(body.order),
        run: null,
        currency: String(body.currency || 'CNY'),
        price: Number(body.price || 0).toFixed(2),
        message: String(body.message || ''),
        snapshot: {},
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      db.quotes.unshift(q)
      return jsonResp(q, 201)
    }
    if (seg1) {
      const q = db.quotes.find((x) => x.id === Number(seg1))
      return q ? jsonResp(q) : jsonResp({ detail: 'Not found' }, 404)
    }
    let rows = db.quotes.slice()
    const order = url.searchParams.get('order')
    if (order) rows = rows.filter((x) => x.order === Number(order))
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || '-created_at') as unknown as S['QuoteDTO'][], page))
  }

  if (resource === 'clients') {
    if (method === 'POST') {
      const c: S['Client'] = {
        id: ++nextAutoId,
        name: String(body.name || '未命名客户'),
        contact: String(body.contact || ''),
        note: String(body.note || ''),
        follow_at: (body.follow_at as string | null) ?? null,
        reminded: false,
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      db.clients.unshift(c)
      return jsonResp(c, 201)
    }
    if (seg1) {
      const c = db.clients.find((x) => x.id === Number(seg1))
      if (!c) return jsonResp({ detail: 'Not found' }, 404)
      if (method === 'PATCH') Object.assign(c, body, { updated_at: nowIso() })
      return jsonResp(c)
    }
    let rows = db.clients.slice()
    const search = (url.searchParams.get('search') || '').trim().toLowerCase()
    if (search) rows = rows.filter((x) => `${x.name} ${x.contact} ${x.note}`.toLowerCase().includes(search))
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || 'name') as unknown as S['Client'][], page))
  }

  if (resource === 'activities') {
    if (method === 'POST') {
      const a: S['Activity'] = {
        id: ++nextAutoId,
        order: Number(body.order),
        body: String(body.body || ''),
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      db.activities.unshift(a)
      return jsonResp(a, 201)
    }
    let rows = db.activities.slice()
    const order = url.searchParams.get('order')
    if (order) rows = rows.filter((x) => x.order === Number(order))
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || '-created_at') as unknown as S['Activity'][], page))
  }

  if (resource === 'payments') {
    if (method === 'POST') {
      const headers = new Headers(init?.headers)
      const idem = headers.get('Idempotency-Key')
      if (idem && seenIdem.has(idem)) return jsonResp(seenIdem.get(idem), 200)
      const p: S['Payment'] = {
        id: ++nextAutoId,
        order: Number(body.order),
        kind: String(body.kind || 'income') as S['KindEnum'],
        amount_cny: Number(body.amount_cny || 0).toFixed(2),
        occurred_at: String(body.occurred_at || nowIso()),
        note: String(body.note || ''),
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      db.payments.unshift(p)
      if (idem) seenIdem.set(idem, p)
      return jsonResp(p, 201)
    }
    let rows = db.payments.slice()
    const order = url.searchParams.get('order')
    const kind = url.searchParams.get('kind')
    if (order) rows = rows.filter((x) => x.order === Number(order))
    if (kind) rows = rows.filter((x) => x.kind === kind)
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || '-occurred_at') as unknown as S['Payment'][], page))
  }

  if (resource === 'notifications') {
    if (seg1 === 'read-all' && method === 'POST') {
      db.notifications.forEach((n) => { Object.assign(n, { read: true, updated_at: nowIso() }) })
      return jsonResp({ read: db.notifications.length })
    }
    if (seg1) {
      const n = db.notifications.find((x) => x.id === Number(seg1))
      if (!n) return jsonResp({ detail: 'Not found' }, 404)
      if (method === 'PATCH') Object.assign(n, body, { updated_at: nowIso() })
      return jsonResp(n)
    }
    let rows = db.notifications.slice()
    const read = url.searchParams.get('read')
    if (read === 'true' || read === 'false') rows = rows.filter((x) => String(x.read) === read)
    return jsonResp(paginate(sortRows(rows as unknown as Record<string, unknown>[], ordering || '-created_at') as unknown as S['Notice'][], page))
  }

  return jsonResp({ detail: `Unknown mock endpoint: ${url.pathname}` }, 404)
}
