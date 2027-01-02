# Personal Memory 参考资料

## 个人工作空间怎么组织

| 参考 | 值得借鉴的做法 | 需要适配的地方 |
| --- | --- | --- |
| [鸭哥的 Context Infrastructure](https://github.com/grapeot/context-infrastructure) | 分开维护用户背景、工作规则、历史观察和技能。定期从经历中提出候选规则，交给本人确认。 | 从用户自己的资料积累偏好。原作者的个人原则只作示例。[配置指南](https://github.com/grapeot/context-infrastructure/blob/main/setup_guide.md) 中的自动整理流程依赖 OpenCode，采用这一思路时需要另选执行方式。 |
| [Matt Pocock 的 The Home Repo Pattern](https://www.aihero.dev/the-home-repo-pattern) | 在一个地方维护跨项目的技能、共享文档和其他项目的索引。各项目保留自己的代码和工作约定。 | 原方案从 Home Repo 启动 Agent。我们希望用户从任意本地项目启动，仍能得到经过授权的个人上下文。 |

Home Repo 用来组织资料和入口。录音、书籍及原始日志可以保留各自的格式和存储位置。哪些内容需要版本管理、哪些只保留引用，留待实际使用验证。

## 如何从现有工具接入

| 使用目的 | Codex 官方文档 | Antigravity 官方文档 | 需要验证的问题 |
| --- | --- | --- | --- |
| 加载稳定偏好 | [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) | [Rules](https://antigravity.google/docs/rules/) | 个人偏好能否随项目切换生效，同时保留用户已有的全局指令和项目约定？ |
| 复用工作方法 | [Skills](https://learn.chatgpt.com/docs/build-skills) | [Skills](https://antigravity.google/docs/skills/) | 相同任务在两个工具里能否找到同一份工作方法？ |
| 开始会话时补充少量上下文 | [Hooks](https://learn.chatgpt.com/docs/hooks) | [Hooks](https://antigravity.google/docs/hooks/) | 两者都提供 SessionStart，但输入输出约定不同。远端不可用时能否照常开始本地工作？ |
| 按需读取云端资料 | [MCP](https://learn.chatgpt.com/docs/extend/mcp) | [MCP](https://antigravity.google/docs/mcp/) | 两者都支持通过 Streamable HTTP 连接远程工具。能否限定到获准的来源，只取所需片段并返回出处？ |

连接查询工具和采集本地会话是两个独立动作。接通远程 MCP 后，仍需验证新会话怎样进入云端、用户怎样控制上传范围，以及另一个工具何时能读到更新。

## 如何收集和找回历史

- [AI Session Export](https://github.com/grapeot/ai_session_export) 可以把 Codex、Antigravity 等工具的会话导出为 Markdown。评估时对照原始对话，检查消息顺序、发言者、引用、用户批注和来源定位，也要检查重复导出和敏感信息处理。
- [Semantic Search Skill](https://github.com/grapeot/semantic-search-skill) 支持对文本建立向量索引，适合试验只记得大意时的检索。可以拿同一组问题和关键词搜索比较，检查能否找到后来改变决定的那条记录。使用外部模型前需明确哪些文本会离开用户授权的存储环境。

分析一段时间内的全部活动时，要先确认记录范围和缺失情况。按相关性排在前面的几条材料，只能说明找到了相关例子。
