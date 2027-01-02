# Technical Decisions

MVP 直接用 Codex 会话担任 Personal Super Agent，优先复用各自已有的 ChatGPT 订阅。由 Codex 负责推理、工具调用和上下文管理。首版不自研 Agent Loop，也不引入 AI SDK 或额外的模型 API。

## 我们自己实现的部分

- **Personal Memory**　原始资料和工作成果保存在自有服务器的文件系统中，用户可以直接查阅和导出。不同对话共用本人的记忆。通过 `AGENTS.md` 和 Skills 指导 Codex 主动搜索授权文件、阅读原文并标明出处。先用现有文件工具，根据评估结果决定是否增加检索组件。
- **Agent Service**　用 TypeScript 和 Node.js 连接 Codex App Server，让不同设备接续同一段对话。用 SQLite 保存可导出的对话记录、任务状态，以及任务与原对话、Worker 会话的关联。
- **交互入口**　用 React PWA 提供跨设备对话、任务查看和资料访问。用 Apple Shortcuts 实现分享和快捷记录，服务端自动保存对话和成果。连续语音先试快捷指令，必要时再做轻量原生客户端。

## 后台任务

普通并行工作优先用 Codex Subagents。需要独立运行、随时补充要求的任务，通过 Codex App Server 或 Antigravity ACP 创建独立 Worker 会话。任务启动后，主会话可以继续聊天。Agent Service 将补充要求转给对应的 Worker，完成后把成果送回原对话。

## 部署与隔离

在同一台云服务器上用 systemd 为两人分别运行服务，通过 Tailscale 访问。每人使用独立的系统用户、数据目录、数据库和模型登录身份。

## 优先验证

1. 在现有订阅额度下，能否一边聊天，一边跨设备给后台任务追加要求并收到符合最新要求的成果。
2. 仅用文件搜索，能否通过[个人上下文评估](contextualization-evaluation.md)中的至少 8 道题（共 10 道）。
3. iPhone 锁屏时，能否只唤醒一次 Siri，全程不碰手机，完成一次提问和两次追问。
