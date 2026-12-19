# Personal Memory · 本地会话 CLI

当前在 macOS、Node 22.22 和系统 sqlite3 下验证。npm ci 后可用 node src/cli.ts 代替下文的 memory。

```sh
memory source discover
memory source add codex
memory source add agy
memory list
memory list agy --json
memory read <ID>
memory search "关键词" --source codex
memory files
```

自动连接时登记当前日志位置和存在的标题索引。自定义 --path 只登记指定目录。早期注册可重新执行 add 确认增加索引。source remove 仅移除注册。未注册的索引不会用于查询。

read 接受来源:ID 或无歧义前缀。read 和 search 可加 --commentary。list、read、search 支持 --json，搜索的 JSON 返回匹配消息全文。部分失败保留正常结果，诊断写 stderr，退出码为 1。所有查询均在本机重新扫描，无上传。

验证用 npm run typecheck 和 npm test。格式调查见 [FORMAT.md](src/connectors/FORMAT.md)。

Codex 自动发现 sessions 和 archived_sessions。旧配置执行一次 `memory source add codex` 确认新增位置。JSON 输出中的 metadata.cwd 是主线程记录的工作目录，缺失时省略。它只描述来源，不作为项目 ID。
