# Personal Memory

- 从 [README](README.md) 和 [技术决策](docs/technical-decisions.md) 了解项目。带日期的调研文档保留候选方案，判断已实现的行为时核对代码和测试。
- 服务端在 `src/server/`，网页在 `src/web/`，部署文件在 `src/deploy/`。修改应用后可在 `src/` 运行 `npm test` 和 `npm run build`。
- 产品定义仅在本地维护。公开提交排除私人访谈、评估原文、个人工作区、数据库和登录凭据。测试使用临时目录和虚构数据。
- 仓库根目录的 `AGENTS.md` 供项目开发使用。运行时 Home 内的助手指令由 [home.ts](src/server/home.ts) 在首次启动时初始化。
