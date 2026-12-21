# 商机雷达 V3 · 前端所需接口清单

> 面向后端（Django REST Framework + PostgreSQL + Redis + Celery + Channels）。
> 前端所有调用集中在 `src/services/http/endpoints.ts` 与 `httpServices.ts`；类型定义见 `src/types/models.ts`。
> 路径、字段如需调整，只改这两处即可，页面组件不受影响。
> 标记说明：**[已有]** V2 已具备的数据能力；**[新增]** 前端已用 Mock 完成交互、需要后端实现。

基础约定

| 项 | 约定 |
| --- | --- |
| 根路径 | `VITE_API_BASE_URL`，默认 `/api/v3` |
| 认证 | `Authorization: Bearer <access>`（建议 SimpleJWT）。401 时前端自动调用刷新接口重试一次，仍失败则回到登录页 |
| 格式 | JSON，UTF-8；时间 ISO 8601（含时区，或约定 Asia/Shanghai 本地时间） |
| 错误 | 非 2xx 返回 `{ "detail": "可读错误信息" }`，前端直接展示 `detail` |
| 分页 | DRF PageNumberPagination：`?page=1&page_size=20`；响应 `{ count, page, pageSize, results }`（若沿用 DRF 默认 `next/previous`，请同时返回 `page`、`pageSize`，或在 `httpServices.listOrders` 中做映射） |
| 金额 | `rate` 为人民币估算时薪；`price / quote / budget` 为项目原币 |
| 投标数 | `bids: null` = 未知，`0` = 未发现投标 |

---

## 1. 认证 [新增]

| 方法 | 路径 | 请求 | 响应 |
| --- | --- | --- | --- |
| POST | `/auth/token/` | `{ username, password }` | `AuthSession`：`{ user:{id,username,displayName}, access, refresh, expiresAt }` |
| POST | `/auth/token/refresh/` | `{ refresh }` | `{ access, refresh?, expiresAt? }` |
| GET | `/auth/me/` | — | `AuthUser` |
| POST | `/auth/logout/` | — | 204（服务端可将 refresh 拉黑） |

前端只把 token 存在内存与 sessionStorage，不落 localStorage，不写入代码。

## 2. 批次与概览

| 方法 | 路径 | 说明 | 响应 |
| --- | --- | --- | --- |
| GET | `/batches/` | **[已有→改造]** 历史批次，按 `stamp` 倒序 | `Batch[]`：`{ id, stamp, stale, total }` |
| GET | `/batches/latest/summary/` | **[新增]** 最新批次概览 | `BatchSummary` |
| GET | `/batches/{id}/summary/` | **[新增]** 指定批次概览 | `BatchSummary` |

`BatchSummary`（指标卡、雷达、散点图、管道、平台分布都用它，不受列表分页影响）：

```ts
{
  batchId, stamp, stale, total,
  low, unknownBids, fast, medianRate, topScore, pipeline, won,
  statusCounts: { 待评估: n, 已收藏: n, 已报价: n, 洽谈中: n, 已成交: n, 已回款: n, 已放弃: n },
  sources: [{ site, candidates, selected, status, ok, task? }],
  errors: [[site, message]],
  points: [{ id, name, site, score, bids, rate, currency, status, low, fast }]
}
```

## 3. 订单列表（服务端搜索 / 筛选 / 排序 / 分页）

`GET /orders/` **[已有→改造]**

| 参数 | 说明 |
| --- | --- |
| `batch` | 批次 ID，缺省为最新 |
| `q` | 搜索：标题、原标题、平台、摘要、备注 |
| `market` | `国内`（currency=CNY）/ `海外` |
| `site` | 平台名 |
| `status` | 跟进状态 |
| `low=1` | 投标 ≤ 10 |
| `fast=1` | `quick && proof` 非空 |
| `ordering` | `-score`（综合）/ `bids`（null 置后）/ `hours` / `-rate`；同分按 `-score` |
| `page`, `page_size` | 分页，page_size ≤ 100 |

响应：`Paginated<Order>`。`Order` 字段与 V2 `orders.json` 一致，另加 `remindAt`、`updatedAt`。

`GET /orders/{leadId}/?batch=` **[新增]**：单条订单（雷达、命令面板、通知跳转到不在当前页的订单时使用）。

`GET /orders/export/?<同列表筛选参数>` **[新增]**：导出 CSV（`text/csv; charset=utf-8`，建议带 BOM）。

## 4. 跟进（线索级，跨批次共享）

| 方法 | 路径 | 请求 | 响应 |
| --- | --- | --- | --- |
| PATCH | `/leads/{id}/` | **[已有→改造]** `{ status?, note?(≤2000), remindAt?(ISO\|null) }` | `{ id, status, note, remindAt, updatedAt }` |
| PATCH | `/leads/bulk/` | **[新增]** `{ ids: number[], status }` | `{ updated: number[] }` |
| GET | `/leads/{id}/events/` | **[新增]** 跟进时间线，倒序 | `LeadEvent[]`：`{ id, leadId, kind, text, at, actor }` |
| POST | `/leads/{id}/events/` | **[新增]** 记录操作（如复制话术）`{ kind, text }` | `LeadEvent` |
| GET | `/leads/{id}/quotes/` | **[新增]** 报价记录 | `QuoteRecord[]` |
| POST | `/leads/{id}/quotes/` | **[新增]** `{ price, hours, cost, message }` | `QuoteRecord`：服务端按 ranking.py 计算 `rate` |

`kind` 取值：`status | note | quote | remind | copy | system`。状态、备注、提醒变更建议由后端自动写入事件。
`remindAt` 到期提醒建议由 Celery beat 扫描，并通过 WebSocket 推送 `notice`。
旧接口 `POST /save/<id>/`（表单 + CSRF）可保留兼容，V3 前端使用 PATCH + Bearer。

## 5. 保存的视图 [新增]

| 方法 | 路径 | 请求 | 响应 |
| --- | --- | --- | --- |
| GET | `/views/` | — | `SavedView[]` |
| POST | `/views/` | `{ name, query }` | `SavedView` |
| DELETE | `/views/{id}/` | — | 204 |

`query` 为 `OrderQuery` 去掉 `page`、`batchId`：`{ q, market, site, status, low, fast, sort, pageSize }`。

## 6. 平台采集 [新增]

`POST /sources/{site}/retry/` → 202，返回 `SourceStatus`（`task: "queued"`）。后续进度通过 WebSocket `source.status` 推送（`running` → `done/failed`）。

## 7. WebSocket（Django Channels）[新增]

地址：`VITE_WS_URL`，默认 `/ws/v3/radar/`。

客户端 → 服务端

```json
{ "type": "auth", "token": "<access>" }      // 连接后第一条消息，避免 token 出现在 URL
{ "type": "subscribe", "batch": 3 }          // 切换批次时重发
{ "type": "ping" }                           // 每 25 秒心跳，服务端回 { "type": "pong" }
```

服务端 → 客户端（`RealtimeEvent`）

| type | 载荷 | 前端行为 |
| --- | --- | --- |
| `order.updated` | `{ order: Partial<Order> & {id}, at }` | 更新列表行 / 图表点，行高亮闪烁 |
| `lead.updated` | `{ leadId, status, note, at, actor }` | 同步他人修改的跟进，并进通知中心 |
| `batch.created` | `{ batch: Batch, at }` | 顶部出现「新批次」胶囊，点击切换 |
| `source.status` | `{ source: SourceStatus, at }` | 更新采集记录，完成时弹提示 |
| `notice` | `{ level: info\|warn\|error, text, at }` | 进通知中心 |

断线后前端指数退避自动重连（1s → 30s），重连成功会重新发送 `auth` 与 `subscribe`。

## 8. 前端已完成、等待后端的交互一览

| 功能 | 前端位置 | 依赖接口 |
| --- | --- | --- |
| 登录 / 退出 / 自动续期 | `LoginPage`、`useAuth`、`http/client` | §1 |
| 指标卡、雷达、散点、管道、平台分布 | `Hero`、`Kpis`、`charts/*` | §2 summary |
| 服务端搜索、筛选、排序、分页 | `Toolbar`、`Pagination`、`useRadarStore` | §3 |
| 跟进保存、下次跟进提醒 | `FollowUpTab` | §4 PATCH |
| 批量改状态 | `BulkBar` | §4 bulk |
| 跟进时间线 | `FollowUpTab` | §4 events |
| 报价计算器、报价记录 | `QuoteTab` | §4 quotes |
| 保存 / 应用 / 删除视图 | `Toolbar` 视图菜单、命令面板 | §5 |
| 导出 CSV | Hero、命令面板 | §3 export |
| 重新采集 | `SourcesDialog` | §6 + §7 |
| 实时更新、通知中心、新批次提示 | `useRadarStore`、`TopBar` | §7 |
