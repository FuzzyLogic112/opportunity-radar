# V3 接口说明

所有下列相对路径以 /api/v3/ 开头，结尾的斜线不可省略。请求和响应使用 UTF-8 JSON。工作台使用 Authorization: Bearer <会话>，旧后台脚本仍可用 Token。V3.1 增量功能见 [接入说明](接入说明.md)。本地前端允许 localhost 或 127.0.0.1 的 3000、5173、4173 端口。服务仅监听回环。文档和 schema 可公开读取，不含真实数据。

## 通用约定

- GET 列表使用 page 从 1 开始，每页 30 条，返回 count、next、previous、results。详情路径在列表后加数字 ID 和斜线。ordering 前缀 - 表示降序。search 为关键词。时间是带时区偏移的 ISO 8601，业务日按北京时间。金额字段一般是十进制字符串，分析快照与仪表盘为数值。
- GET、PATCH 返回 200，创建通常 201，采集 202。400 可能是字段错误、detail 或数组，401 检查 Token，404 检查 ID 或页码，405 检查方法。防止重复提交资金流水，使用相同的 Idempotency-Key 和请求体重试，未带键时超时先查账。无删除接口。禁止将外部订单文本当 HTML 直接显示。
- 状态枚举、必填字段、请求示例类型见 schema.ts 与 openapi.json。以下为业务速查。

|模块|读取与操作|说明|
|---|---|---|
|仪表盘|GET dashboard/|orders、low、quick、won、conversion、stages、income、expenses、profit、outstanding、pipeline、by_source、by_month|
|商机|GET orders/ 和 orders/{id}/，PATCH orders/{id}/|支持 market=cn 或 intl、source、client、status、run、quick、max_bids、min_score、search、ordering。更新 status、note、client、contract_cny，状态变更记入活动|
|方案报价|GET 与 POST quotes/，GET quotes/{id}/|按 order、run、currency 查。新增传 order、currency、price、message。手工报价独立留档，run 为空，不覆盖自动分析|
|沟通时间线|GET 与 POST activities/，GET activities/{id}/|按 order 查。传 order、body|
|客户|GET 与 POST clients/，GET 与 PATCH clients/{id}/|name、contact、note、follow_at。可清空提醒时间，变更后重新计时。search 和 ordering=follow_at|
|收支|GET 与 POST payments/，GET payments/{id}/|order、kind、amount_cny、occurred_at、note。按 order、kind 查|
|平台|GET sources/ 和 sources/{id}/，PATCH sources/{id}/|仅编辑 enabled。用 market 和 enabled 过滤。count 是最近采集候选数量|
|批次|GET runs/ 和 runs/{id}/，POST runs/collect/|无需请求体，后台采集。已在执行时返回当前批次。按 status 查，sources 为平台名到 [数量,状态] 的映射|
|待审|GET candidates/ 和 candidates/{id}/|按 run、source、search、ordering=bids 筛选。不要把相对发布时间当作当前时间|
|分析|GET providers/，POST candidates/{id}/analyze/|即时分析仅支持已配置的外部或本地模型。返回草稿，不会发布。默认 codex 是定时任务，不提供即时推理|
|审核发布|POST runs/{id}/publish/|仅限 review 批次，一次性提交本批全部精选 items。必须先核对原文和报价，操作会写库。空数组表示本批没有入选订单|
|通知|GET notifications/ 和 notifications/{id}/，PATCH notifications/{id}/|read 布尔型，按 read 筛选。客户提醒和采集结果只发到站内|
|偏好|GET 与 PATCH settings/1/|scheduled、keywords、exclude、weights、provider、notify。关键词按逗号或换行分隔，包含任一、排除优先。权重是 5 个整数，总和 100，只影响后续发布|
|实时|POST ws-ticket/|返回 ticket。45 秒内单次使用，见下文|

## 订单页

source 是平台 ID。latest 是最新审核快照，站点、标题、需求、时间提示、预算分别是 site、title、brief、when、budget。显示 quote、message、hours、risk、proof、pay、rule。bids 为 null 表示未知，0 才是零人。quick 与 proof 同时成立才可标为快款。open 仅表示当时有可投依据。旧批次筛选 orders/?run= 仍返回订单当前状态，历史价格和话术从 quotes/?run= 的 snapshot 读取。相同链接跨批次复用订单。

评分按竞争、范围与买家信号、回款、交付速度、预计时薪五项计算。latest.parts 为按 35/25/20/10/10 计的原始分，顶层 score 经过配置加权。hourly_cny 用原币价格乘汇率、扣 15% 费用预留和成本后除以工时。不能将估算当成收益保证。

## 资金与转化

contract_cny 是手工确认合同额。每笔 amount_cny 是正数。income 收入，refund 退款，fee 手续费，ai 模型成本，cost 其他成本。净收入扣退款，利润再扣三类支出。outstanding 汇总已填写合同额的未收差额。by_month 和 by_source 为净利润。pipeline 为已报价和洽谈中订单按最新审核报价估算的人民币金额。won 包含已成交、制作中、待验收、已完成、已回款，conversion 为 won / 全部订单，取值 0 到 1，非 AI 成交概率。

## 发布与实时更新

发布体见 demo.json 的 review。candidate 是候选 ID，url 必须与来源完全一致。message 内需包含币种、空格和金额，例如 USD 120。不得伪造履历、已付款或托管状态。funded 或 quick 为 true 时必须有 proof。一个批次不可重复发布。开发演示只在 mock 中操作。

浏览器使用 new WebSocket('ws://127.0.0.1:8876/ws/v3/', ticket)，第二个参数是子协议。事件结构为 {"kind":"orders","id":2}。按 kind 刷新相应资源，runs 变更时同步刷新 orders、quotes、dashboard 和 sources。断线后重新换票，短时间退避，必要时回退到 15 秒轮询。不要把长期 Token 放进 WebSocket URL。

