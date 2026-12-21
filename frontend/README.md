# 商机雷达 V3 · 前端工程

React 19 + TypeScript + Vite 7。沿用 V2 的 Pro 视觉与苹果式动效，前后端分离，数据源可在 Mock 与真实后端之间切换。

## 快速开始

```bash
npm install
npm run dev:mock        # 浏览器内 Mock 数据，打开 http://localhost:5173
npm run dev             # 连接真实后端（Vite 代理到 DEV_PROXY_TARGET，默认 http://127.0.0.1:8000）
npm run build           # 生产构建 → dist/（连接真实后端）
npm run build:mock      # Mock 构建 → dist/
npm run build:preview   # Mock + 单文件 HTML → dist-preview/index.html，可直接发给别人打开
npm run typecheck
```

Node ≥ 18。Mock 登录：任意账号，密码不少于 4 位（已预填）。

## 环境变量

复制 `.env.example` 为 `.env.local` 修改。只放公开配置，**不要写入任何密钥或 Token**。

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `VITE_DATA_SOURCE` | `mock` 浏览器内模拟；`http` 真实后端 | `http` |
| `VITE_API_BASE_URL` | REST 根路径 | `/api/v3` |
| `VITE_WS_URL` | WebSocket 地址，相对路径自动拼 ws(s):// | `/ws/v3/radar/` |
| `VITE_MOCK_LATENCY` | Mock 网络延迟（ms） | `280` |
| `DEV_PROXY_TARGET` | 仅开发服务器代理用，不会打包 | `http://127.0.0.1:8000` |

模式文件：`.env.development`（http）、`.env.mock`、`.env.preview`、`.env.production`。

## 目录结构

```
src/
  types/models.ts            统一数据结构（Order、BatchSummary、OrderQuery、RealtimeEvent…）
  config/env.ts              读取环境变量
  services/
    contracts.ts             AuthService / OrdersService / RealtimeService 接口
    index.ts                 按 VITE_DATA_SOURCE 选择实现，导出 api
    http/                    真实后端：client（Bearer、401 自动刷新、错误映射）、endpoints、httpServices、wsRealtime
    mock/mockServices.ts     Mock 实现（服务端式搜索/筛选/排序/分页、延迟、错误、实时事件）
    auth/tokenStore.ts       Token 仅存内存 + sessionStorage
  mocks/                     Mock 种子数据与内存数据库（与组件完全分离）
  domain/                    评分算法（与 ranking.py 一致）、格式化工具
  hooks/                     useRadarStore（工作台状态）、useAuth、useCountUp
  components/
    layout/                  TopBar、Hero、Kpis、Workspace、LoginPage
    charts/                  Radar、Scatter、Funnel、PlatformBars（纯 SVG，无图表依赖）
    orders/                  Toolbar、OrderList（FLIP 动画）、OrderRow、Pagination、BulkBar
    inspector/               Inspector（概览 / 报价 / 跟进）、QuoteTab、FollowUpTab
    overlays/                CommandPalette（⌘K）、SourcesDialog
    ui/                      Icon、Seg/Tabs、Popover、Dialog、Island（灵动岛提示）、Count
  styles/                    app.css（设计令牌与组件样式）、extra.css（V3 新增）
docs/API_CONTRACT.md         接口清单（给后端）
```

## 替换数据源

页面只通过 `api`（`src/services/index.ts`）取数据。对接后端时：

1. 设 `VITE_DATA_SOURCE=http`；
2. 若路由与约定不同，只改 `services/http/endpoints.ts`；字段不同在 `httpServices.ts` 里做映射；
3. 需要新数据源（如 GraphQL）时实现 `contracts.ts` 的三个接口并在 `index.ts` 注册。

## 功能与交互

- 登录、退出、Token 自动续期，401 回登录页
- 服务端搜索 / 市场 / 平台 / 状态 / 低竞争 / 快款筛选，四种排序，分页与每页条数
- 保存视图（创建、应用、删除），筛选条件在会话内记忆，`?batch=` 可分享批次
- 指标卡点击即筛选；管道、平台分布、散点、雷达均可点击联动
- 详情：概览（风险、回款规则、快款依据、评分构成与估算公式、原文摘要）、报价（计算器实时时薪、写入话术、记录报价、复制话术）、跟进（状态、备注、下次跟进提醒、时间线）
- 批量勾选改状态、导出 CSV、平台重新采集（任务进度实时推送）
- 实时通道状态、通知中心、「新批次」提示、实时更新行闪烁
- ⌘K 命令面板；快捷键 `/` `J` `K` `←` `→` `X` `C` `O` `⌘S` `Esc`
- 深浅色（View Transitions）、手机底部弹层可下拉关闭、`prefers-reduced-motion` 全部动效关闭

Mock 下测试保存失败：在备注里写 `#fail` 再保存，会返回 500，编辑内容保留。

## 安全

- 代码中没有任何真实 API Key / Token；Mock 会话标识为运行时随机生成
- 所有外部文本以 React 文本节点渲染，不使用 `dangerouslySetInnerHTML`
- 外链统一 `rel="noopener noreferrer"`；WebSocket Token 通过首条消息发送而非 URL
