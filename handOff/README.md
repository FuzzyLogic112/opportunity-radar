# 商机雷达 V3.1 · 接口资料

当前前端为 React + TypeScript + Vite。请使用工作台的 src/services/business/，浏览器只保留工作台会话。完整联调和升级说明见 [接入说明](接入说明.md)，以此覆盖以前版本的独立认证要求。

- openapi.json 和 schema.ts 描述当前 27 个业务路径、37 个操作，不含 /desk/。生产请求须带工作台 Bearer，会话由 /desk/auth/token/ 返回。原生 Token 仅供既有后台脚本使用。
- 这里旧版 client.ts、example.ts 与 mock.mjs 是独立的协议演示文件，不用于生产浏览器接入。demo.json 仅含测试样例，供 daily.py 审核格式参考。请勿导入真实数据库。
- 更新正式契约后同步工作台 src/services/business/schema.ts。验收前在项目根目录运行 python check_unified.py。

