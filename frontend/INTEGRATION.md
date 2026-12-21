# 商机雷达工作台

原压缩包为 React 19、Vite 7、TypeScript 项目。生产使用同源 /desk/ 适配层，原始 /api/v3/ 继续提供服务。WebSocket 地址为 /ws/v3/，先从 /desk/ticket/ 获取一次性子协议。登录会话存在当前标签的 sessionStorage，有效期 12 小时。禁止在 VITE 变量内放入长期密钥。

本地开发先启动 Radar-V3，再执行 npm ci --ignore-scripts 和 npm run dev。打包执行 npm run build，复制 dist 中的 index.html 和 assets 到后端 web-dist 目录。使用 Node.js 20.19.6 已通过编译。后端的 core/desk.py 是接口适配实现。重新部署请使用配套的 Radar-V3-Integrated 源码，原 V3 缺少工作台适配层。

审核完成的批次才进入工作台。采集记录中的重试会创建一个独立的待审核批次，不覆盖历史订单。报价保存为独立记录，保留原始报价；跟进、提醒、视图和事件写入 PostgreSQL。工作台没有独立的财务、客户档案、模型设置页面。
