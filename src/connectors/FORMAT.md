# 本机会话格式

以下规则来自 2026-12-18 的本机观察。应用升级后，运行 npm run inspect -- codex 或 npm run inspect -- agy 重新检查已注册目录。统计按文件和事件计数，包含副本、子线程和无文字事件，不能当成可见会话数。检查脚本只复用逐行读取，不调用会话解析器。

## Codex

session_meta 的 session_id 标识会话，缺失时使用 id。带 parent_thread_id、source.subagent 或线程 ID 不同的文件作为关联日志。正文只读 event_msg → item_completed → UserMessage / AgentMessage。直接读 response_item 可能包含注入的环境上下文。默认过滤 commentary。标题来自已登记的 session_index.jsonl 的 thread_name。

## AGY

以 .system_generated/logs 上层目录名识别会话。同位置两种 transcript 的事件可以对齐，但普通版会用截断标记替换正文中间部分。50 组独立样本中，29 组存在对话差异。优先使用有用户文字的 full，普通版备用。多个副本按提取的消息数量取长，非前缀冲突报告，等长保留先遇到的副本。step_index 可能重复，保留文件行序。只取 USER_REQUEST 包裹的请求和 PLANNER_RESPONSE 的文字，包括带工具调用的文字。标题从已登记的 conversation_summaries.db 只读查询。

## 验证

npm test 使用 tests/sessions.test.mjs 内的虚构样本覆盖上述关键行为。测试通过只能说明已有样本被正确处理。观察到新结构时先补一个能重现差异的脱敏样本。真实日志不入库。

Codex 活跃与归档目录共享会话身份。按会话 ID 合并主线程文件，按原生消息 ID 去重，时间齐全时按消息时间合并排序。无消息 ID 时保留原文，不按文字猜测重复。metadata.cwd 来自首个提供工作目录的主线程元数据，子线程不覆盖它。
