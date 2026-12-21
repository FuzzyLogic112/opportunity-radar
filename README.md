# 商机雷达 Opportunity Radar (V3.1)

> **单用户本机优先的全栈外包商机采集、人工/AI 辅助审核、净时薪评估与订单跟进工作台**  
> Local-first full-stack freelance opportunity discovery, verification, net-hourly-rate estimation, and CRM/ledger workbench.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-6366f1?logo=githubpages&logoColor=white)](https://fuzzylogic112.github.io/opportunity-radar/)
![Python 3.13](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![Django 5 + DRF](https://img.shields.io/badge/Backend-Django%205%20%2B%20DRF%20%2B%20Celery-092E20?logo=django&logoColor=white)
![React 19 + Vite 7](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript%20%2B%20Vite%207-61DAFB?logo=react&logoColor=black)

> **在线体验前端工作台（GitHub Pages Mock 演示，全量 9 页面可交互，无需后端）**：  
> 👉 **https://fuzzylogic112.github.io/opportunity-radar/**

---

## 界面预览

### 今日工作台（深色模式）
![今日工作台（深色模式）](docs/screenshots/workbench-dark.png)

### 核心视图一览

| 订单列表 · 实时报价计算器与话术面板 | 每日候选审核 · AI 辅助草稿核验 |
| :---: | :---: |
| ![报价计算器与话术面板](docs/screenshots/workbench-quote.png) | ![每日候选审核](docs/screenshots/review-audit.png) |
| **经营总览 · 实收台账与来源净利润** | **今日工作台（浅色主题）** |
| ![经营总览](docs/screenshots/dashboard-overview.png) | ![浅色主题工作台](docs/screenshots/workbench-light.png) |

<details>
<summary>📱 展开查看移动端自适应视图</summary>
<p align="center">
  <img src="docs/screenshots/mobile-workbench.png" alt="移动端自适应工作台" width="320" />
</p>
</details>

---

## 核心特性

- **多平台公开需求采集（28 源参考配置）**：覆盖国内外公开需求大厅，按 URL 去重入库；内置只读详情核验器（`verify_details.py`），严格区分页面返回（`received`）、跳转登录（`login`）、反爬/验证码（`challenge`）、空壳（`thin`）与 HTTP 状态异常。
- **严谨的净时薪与回款评估模型（`core/ranking.py`）**：
  - `预计人民币净时薪 = (原币报价 × 折算率 × 0.85 − 额外成本) ÷ 总工时`（工时含沟通、质检与返工）。
  - **禁止伪造数据**：未知投标数严格记录为 `null`（绝不填 `0` 或拿浏览量充当投标数）；资金托管（`funded`）与快速回款（`quick`）须独立提供可核验证据（`proof`），缺证据一律为 `false`。
- **可审计的每日审核与内部发布契约（`daily.py` + `core/serializers.py`）**：
  - `daily.py export` 导出当日候选与逐条原文快照至 `private/daily.json` 与 `private/details/`。
  - `daily.py publish` 通过 `Review` / `Approval` 序列化器强校验（原链匹配、可投状态、ISO 币种金额话术一致、无历史重复、无并发草稿冲突）后原子发布至内部订单库。
- **现代化全栈工作台（React 19 + TypeScript + Vite 7）**：
  - 今日工作台、采集中心、候选审核（含协同草稿版本冲突保护）、全部订单看板、客户管理、收支台账（幂等防重复记账）、经营总览、通知中心、策略设置。
  - 支持 WebSocket 实时推送（一次性 Ticket 鉴权，Token 不进 URL）、`⌘K` 命令面板、深浅色主题、手机端适配，以及纯前端 **Mock 预览模式**。
- **严格的安全与合规边界**：
  - **只读公开页面，绝不自动外发**：系统只做公开信息整理与内部入库，不自动登录第三方平台、不自动发送私信/报价/投标、不自动签约或付款。
  - **本机单用户隔离**：默认仅监听 `127.0.0.1:8876`，API 响应带 `Cache-Control: private, no-store`，网页原文一律视为不可信外部数据。

---

## 架构概览

```mermaid
flowchart LR
    Beat["Celery Beat (08:45)"] --> Worker["Celery Worker + Scrapling/BS4"]
    Worker --> PG[(PostgreSQL 17)]
    Daily["daily.py export / verify_details.py"] --> PG
    Daily --> Review["人工 / AI 审核 (approved.json)"]
    Review --> Pub["daily.py publish (DRF 强校验)"]
    Pub --> PG
    PG --> API["Django 5 + DRF + Channels (ASGI :8876)"]
    Redis[(Redis 8)] --> API
    Redis --> Worker
    Web["React 19 + Vite 7 工作台 (frontend/)"] <-->|REST + WS Ticket| API
```

### 目录结构

```text
.
├── backend/              # Django ASGI / Celery / URLs / Settings 配置
├── core/                 # 数据模型、DRF 序列化契约、净时薪评分、审核发布服务、工作台适配层、单测
├── frontend/             # React 19 + TypeScript + Vite 7 前端工作台源码（支持独立 Mock 模式）
├── handOff/              # OpenAPI 3 契约、生成的 TypeScript Schema、Mock 服务与接口接入说明
├── sources.py            # 采集源注册表与抓取入口
├── extra_cn.py           # 国内公开平台适配器
├── extra_global.py       # 国际公开平台适配器
├── extra_east.py         # 东亚/港台公开平台适配器
├── radar_base.py         # 通用采集基类（继承自 MIT 项目）
├── verify_details.py     # 只读详情页核验与防 SSRF/跳转校验
├── daily.py              # 每日导出（export）与校验发布（publish）CLI
├── bootstrap.py          # 数据库种子初始化与 API Token 生成
├── start.py / infra.py   # Windows 本机嵌入式 PostgreSQL/Redis + Uvicorn/Celery 一键启动器
├── Dockerfile            # 多阶段构建（Node 22 构建前端 + Python 3.13 运行后端）
├── compose.yaml          # Docker Compose 完整编排（PostgreSQL 17 + Redis 8 + API + Worker + Beat）
└── .env.example          # 环境变量模板（严禁提交真实 .env 与 private/ 目录）
```

---

## 快速开始

### 方式一：在线或本地 10 秒体验前端 Mock 工作台（无需数据库）

- **直接在线体验（推荐）**：访问 GitHub Pages 演示站 [https://fuzzylogic112.github.io/opportunity-radar/](https://fuzzylogic112.github.io/opportunity-radar/)，自动以演示访客进入，全量 9 个页面（今日工作台、采集中心、候选审核、全部订单、客户管理、收支台账、经营总览、通知中心、策略设置）均在浏览器内存 Mock 中完整可交互，不产生外网请求。
- **本地启动 Mock 模式**：

```bash
cd frontend
npm install
npm run dev:mock
```

打开浏览器访问 `http://localhost:5173`，即可在本地体验完整前端工作台、筛选排序、评分计算、审核草稿、看板联动与模拟实时更新。

### 方式二：Docker Compose 一键全栈部署（推荐）

1. 复制环境变量模板并生成强随机密钥：

```bash
cp .env.example .env
# 用以下命令生成 3 个不同的随机密钥分别填入 .env 的 SECRET_KEY / POSTGRES_PASSWORD / REDIS_PASSWORD
python -c "import secrets; print(secrets.token_hex(32))"
```

2. 创建工作台登录密码文件（仅本机可读，切勿提交到 Git）：

```bash
mkdir -p private/docker
python -c "import secrets; print(secrets.token_urlsafe(18))" > private/docker/workbench-password.txt
```

3. 构建并启动全套服务（自动编译 React 前端并初始化 PostgreSQL 17、Redis 8、Django 迁移与初始源）：

```bash
docker compose up -d --build
```

4. 浏览器访问 `http://127.0.0.1:8876/`，使用账号 `owner` 及 `private/docker/workbench-password.txt` 中的密码登录。

### 方式三：本地开发环境运行

- **Python 环境**：推荐 Python 3.13，安装依赖 `pip install -r requirements.txt`（或 `uv pip install -r requirements.txt`）。
- **数据库与缓存**：准备本地 PostgreSQL 17 与 Redis 8，在 `.env` 配置连接信息与密钥。
- **初始化与启动**：
  ```bash
  # 构建前端静态资源到 web-dist/
  cd frontend && npm ci && npm run build && cd ..
  cp -r frontend/dist web-dist

  # 初始化数据库、管理员账号与默认来源
  python manage.py migrate
  python bootstrap.py

  # 创建工作台密码
  mkdir -p private
  python -c "import secrets; print(secrets.token_urlsafe(18))" > private/workbench-password.txt

  # 启动 API、Celery Worker 与 Celery Beat
  python -m uvicorn backend.asgi:application --host 127.0.0.1 --port 8876 --no-access-log
  python -m celery -A backend worker -P solo -l INFO
  python -m celery -A backend beat -l INFO -s private/beatdb
  ```

---

## 每日审核与发布流程

1. **导出与逐条原文核验**：
   ```bash
   python daily.py export
   ```
   等待输出 `Ready <run_id> <key> <count> <counts>`，核验结果保存在 `private/daily.json` 与 `private/details/<date>-<run_id>/`。
2. **人工或 AI 辅助审核**：逐条核查正文、可投状态、真实竞争人数、预算、交付范围与付款托管证据，按 `core/serializers.py` 的 `Review` / `Approval` 契约生成 `private/approved.json`。
3. **校验并发布至内部订单库**：
   ```bash
   python daily.py publish
   ```
   发布前自动校验日期、批次号、序列化契约、无历史重复与详情核验完整性，校验通过后原子写入 `Order` 与 `Quote`。

### 可选：单条候选即时模型草稿

如需在审核页点击单条候选生成报价草稿，可在 `.env` 中配置任意一种 OpenAI 兼容接口（`OPENAI_*`、`GEMINI_*` 或本机 Ollama `LOCAL_MODEL`），并在策略设置中切换模型。未显式点击分析时不会向外部模型发送任何数据。

---

## 开发测试与契约生成

```bash
# 前端类型检查与生产构建
cd frontend && npm run typecheck && npm run build

# 后端单元测试（需已运行 PostgreSQL 与 Redis）
python manage.py test core --noinput

# 重新导出 OpenAPI 契约与 TypeScript 类型
python manage.py spectacular --format openapi-json --file handOff/openapi.json --validate
```

详细 API 与 WebSocket 对接说明见 [`handOff/API.md`](handOff/API.md) 与 [`handOff/接入说明.md`](handOff/接入说明.md)。

---

## 安全与免责声明

1. **仅限本机单用户使用**：默认未启用 HTTPS、公网鉴权或多人隔离，切勿直接将端口暴露到公网。
2. **绝不提交敏感文件**：`.env`、`private/`（含数据库、密码、API Token、真实订单快照与日志）均已列入 `.gitignore`，开源或二次分发前请务必再次核查。
3. **遵守目标网站条款**：本项目采集器仅读取公开列表与公开详情页，不绕过登录墙、验证码或付费墙，严禁用于自动群发消息、自动投标或违反第三方平台服务条款的用途。

---

## License

本项目采用 [MIT License](LICENSE) 开源（采集基类代码继承自原 MIT 协议项目）。
