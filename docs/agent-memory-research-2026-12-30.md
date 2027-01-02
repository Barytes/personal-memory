# Agent 如何发现并利用个人上下文

2026-12-30 · Personal Memory 技术调研笔记

本笔记整理 2026 年 10 至 12 月的公开研究和产品更新，另用现行文档解释客户端行为。日期指所引文章、版本或研究页面标注的时间。以下方案尚未在我们的两台电脑上验证。

## 从一次错过的查阅说起

用户提出“给 Personal Memory 设计一个 OKR”。AI 给出了一长串指标。直到用户提醒，AI 才去查 Superlinear Academy 的 AI Architect 课程，发现用户熟悉的案例只用很少的验收条件就说清了目标。

这个例子区分了三个问题。能否找到第 26 节，属于事实检索。能否从过去多个项目里发现反复出现的困难，属于模式发现。面对一个新的设计任务，能否自己想到要参考这门课，并用课程里的方法写出更合适的 OKR，才是这里关注的 Contextualization。它可以借助前两种能力，也可以只用一条已确认的偏好。

**设计假设**　给 Agent 一份简短的资料地图，允许它按需展开、直接搜索和核对原文，可能减少用户亲自回忆和搬运资料的工作。地图的价值要看任务结果如何改变。

## 地图什么时候有用

[Anthropic，11 月 6 日，The Components of Agent Memory](https://www.anthropic.com/research/components-of-agent-memory) 将记忆分为可搜索的原始轨迹、工作笔记、相互链接的专题页和开场加载的少量信息。后台整理（Dreaming）可以对照原文修正错误，把细节移到专题页，在上层留下链接。

在 Stainless 约 35 万份文件、4.2 亿 tokens、25 道题的实验中，各方案满足评分标准的比例如下。

| 检索方式 | 得分 |
| --- | ---: |
| 只搜索原始资料 | 53% |
| 只用构建最充分的 Wiki | 48% |
| Wiki 配合搜索 | 61% |

组合方案平均每题还节省约 2 万 tokens。这里没有抵扣建库开销，最大规模的 Wiki 经历了 128 轮会话。另一组跨文档推理题上，使用 Wiki 得分 87%，直接搜索为 73%。答案集中于单份文件的任务未见明确提升。还有一次 Wiki 膨胀到原文的 1.77 倍。这些企业材料上的小样本不能预测个人任务的收益。

[火山引擎 OpenViking](https://github.com/volcengine/OpenViking) 用一句摘要判断相关性（L0），用目录概览规划探索（L1），需要细节时读原始文件（L2）。[12 月 24 日合入的 PR #9786](https://github.com/volcengine/OpenViking/pull/9786) 在 SuperAgent 已有的 list、search、read 工具中加入带摘要的目录树和分层读取。已知目标可以直接跳到原文。开发者在目录摘要测试中观察到 Sonnet 自主采用 3/3 次，Haiku 为 0/3，另一项概览测试两者均为 0/3。样本只够提示一个风险，工具可用并不保证模型主动使用。

## 不同资料各自回答什么问题

| 问题 | 近期证据 | 对 Personal Memory 的启发 |
| --- | --- | --- |
| 当时怎么说，现在怎么做？ | [OpenAI 12 月更新](https://community.openai.com/t/agents-api-update-memory-and-history-across-sessions/1425641)和[官方指南](https://developers.openai.com/api/docs/guides/agents-api/sessions/memory-and-history)区分可编辑笔记与历史原话 | 修正理解时保留当时的原话。现实进度还要查当前文件 |
| 一场长对话怎么浏览？ | [AWS AgentCore，11 月 17 日](https://aws.amazon.com/about-aws/whats-new/2026/11/amazon-bedrock-agentcore-memory-full-session-summaries/)在启用摘要策略的会话里并存整场动态概览和分段摘要 | 先看讨论进度，关键决定再查具体消息和发言者 |
| 跨来源怎么组织？ | [Google Developers，12 月 18 日，方案六](https://developers.googleblog.com/self-evolving-ai-in-practice-six-emerging-enterprise-patterns/)按项目关联文档、表格、会议记录，检查新旧冲突 | 文件按来源维护，专题页跨来源引用。属于工程参考设计，未证明个人场景效果 |
| 哪个偏好仍有效？ | [微软研究院 STRATA，12 月](https://www.microsoft.com/en-us/research/publication/strata-spatiotemporal-alignment-of-agentic-memory-for-long-horizon-preference-tracking/)追踪偏好随时间的变化 | 保留时间、适用范围与修订依据。相似度无法证明旧决定仍有效 |
| 谁可以处理这些资料？ | [腾讯混元 MemHub](https://github.com/Tencent-Hunyuan/Hy-Memory/blob/main/memhub/README.md)将来源采集、模型处理、宿主读取分开授权，[11 月更新](https://github.com/Tencent-Hunyuan/Hy-Memory/blob/main/CHANGELOG.md)包含直接检索原始会话的轻量模式 | 我们两人即使共用第三方账号，也不能据此判断资料归属。先确定个人空间和授权，再生成地图和搜索结果 |

更早的背景材料可参阅 [OpenAI，6 月 4 日，Dreaming](https://openai.com/index/chatgpt-memory-dreaming/)。它讨论如何持续整理过往对话、让偏好影响新任务，以及在情况变化后更新记忆。

## 地图如何进入 Agent 的上下文

长期文件空间和模型本轮能看到的内容是两回事。对话、工具说明、返回结果和工作文件都占用窗口。下面是客户端现行机制，不代表它们都在本季度首次上线。

- [Claude Code](https://code.claude.com/docs/en/memory) 开启自动记忆时，开局加载 MEMORY.md 前 200 行或 25 KB，先达到者为准。专题文件按需读。这个上限是产品实现，不能直接当作我们的最佳预算。
- [Codex 公开读取模板](https://github.com/openai/codex/blob/main/codex-rs/ext/memories/templates/memories/read_path.md)展示从概览到可搜索引、会话摘要、原始证据的一条路径。[本地记忆文档](https://learn.chatgpt.com/docs/customization/memories)说明存在不同存储版本。[12 月 23 日更新](https://learn.chatgpt.com/docs/changelog?date=2026-12-23)还将即将输入的用户文本纳入压缩预算。
- [Antigravity Skills](https://antigravity.google/docs/skills/) 先显示名称与描述。[MCP 默认延迟加载](https://antigravity.google/docs/mcp/)时，工具的完整说明可能要等模型决定查看后才出现。只把“有产品设计课程”写进工具参数说明，Agent 可能发现不了。[长会话还会自动压缩](https://antigravity.google/docs/learn/context-and-tokens/)。
- [Google ADK](https://docs.cloud.google.com/gemini/platform/scale/memory-bank/use-with-adk) 支持每轮预加载相关记忆，也允许模型自主调用。它展示的是开发者可选机制，不能据此推断 Gemini 客户端的内部实现。

可先验证开局给短入口、细节由 Agent 自取的组合。[Codex Hooks](https://learn.chatgpt.com/docs/hooks) 和 [Antigravity Hooks](https://antigravity.google/docs/hooks) 都有 SessionStart，但输出和压缩后的行为需要分别验证。Codex 启动时 MCP 可能尚未就绪。云端暂时不可用也应允许继续本地工作，不能把旧概览误当最新事实。

## 最小实验

沿用云端文件、Web 应用和 Mac 采集程序。先用几条手工核对的主题入口验证价值，暂缓自动建图和定期全库重写。

| 层次 | 产品设计任务中的示例 |
| --- | --- |
| 开场地图 | 产品定义与验收可参考 AI Architect 课程，以及用户过去对求职 OKR 的反馈 |
| 专题概览 | 第 26 节含产品简报示例，第 32 节含记忆评估示例。用户希望正常使用后即可验收 |
| 原始证据 | 课程原文、用户原话、当前项目文档。区分课程示例、用户决定和 AI 建议 |

已知文件可直接读。陌生任务允许沿专题探索。需要全时段分析时提供可遍历清单、覆盖范围与缺失说明。每层都要能重新进入，并限制在当前用户和 Agent 已获授权的资料范围内。收藏的文章只能作为资料，不能自动成为常驻指令。相关风险见[微软研究院 MemoryDojo，11 月](https://www.microsoft.com/en-us/research/publication/memorydojo-benchmarking-poisoning-through-llm-agent-memory/)。

用已发生的任务做内部回放，对照原生 Agent、接入资料搜索、再加短地图三种情况。保持任务和可见项目文件一致，别把答案或来源写进提问。分别在 Codex 和 Antigravity 检查以下问题。

1. 没有被提醒时，Agent 是否发现了关键资料？有没有漏掉更新、用错人或混淆发言者？
2. 哪一条个人信息具体改变了交付物？仅提到课程名不能证明用上了课程。
3. 不需要个人资料时，是否引入无关信息？地图省下的查找成本能否覆盖生成和维护开销？

[微软研究院 MemSteer，10 月](https://www.microsoft.com/en-us/research/publication/memsteer-turning-user-histories-into-supervision-for-agent-memory-optimization/)提供了从历史构造证据与评估问题的思路。[JARVIS-Bench，11 月收录](https://www.microsoft.com/en-us/research/publication/jarvis-bench-benchmarking-personal-intelligence-agents-on-long-horizon-real-user-daily-traces/)则将评估扩展到隐含偏好和跨领域迁移。上述回放用于诊断设计，日常用户无需重复完成任务。
