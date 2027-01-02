# 个人记忆与个人助手，有哪些开源项目可以直接用

2027-01-01 · 选型调研。依据官方文档、商店页面、项目仓库和版本记录。没有部署、登录或导入私人资料。文中的“可直接用”指已有客户端、命令或配置入口，仍需安装、授权和验证。组合建议不代表已做产品决策。

## 最值得先试的组合

**先用 OpenViking 管个人资料，用 OpenClaw 作为统一助手。** 如果想把手机收藏的文章、划线和截图单独放在一个方便自己翻看的地方，再加 Karakeep。三者里前两个已有现成插件连接。最值得自己做的部分是让收藏和日常产出按授权持续进入记忆库，能追到原文，改错后也能更新。

| 在日常生活中使用 | 已有入口 | 我们还要验证或补上 |
| --- | --- | --- |
| 在 Mac 上翻一本书的全部批注，查上周记下的想法 | [OpenViking Desktop](https://docs.openviking.ai/zh/agents/openviking-desktop) 能挂接自托管服务、同步选定文件夹、浏览和编辑资料，查看每轮取回了什么 | 书和笔记先导出。手机端跨来源浏览的便利程度还要试，桌面工作台已有的功能不用重写 |
| 在手机上把文章、照片或一句话存下来 | [Karakeep](https://github.com/karakeep-app/karakeep)（AGPL-3.0）有苹果分享入口、浏览器扩展、列表、检索、[批注和截图](https://github.com/karakeep-app/karakeep/blob/main/skills/SKILL.md)。可由本人直接翻阅 | 授权哪部分给 AI，网页没抓到正文时怎么补，删除时怎么处理副本 |
| 在新对话问问题，助手自己想起某条批注 | [OpenViking 为 OpenClaw 提供的插件](https://docs.openviking.ai/zh/agents/openclaw) 会在回复前取回相关背景，之后保存本轮对话。可用[召回记录](https://docs.openviking.ai/zh/agents/openviking-desktop)查证 | 这条批注有没有改变建议？同一件事有新决定时，助手能不能用对版本？ |
| 在电脑开聊，拿手机继续，做饭时用语音，回到 iPad 追问 | [OpenClaw 共用会话](https://docs.openclaw.ai/concepts/session-attachment)、[iOS 语音](https://docs.openclaw.ai/platforms/ios)、[Mac 节点](https://docs.openclaw.ai/nodes) | 锁屏启动、语音路径能否读外部记忆、两人隔离都要实测 |

可核对的发布版本有 [OpenViking v0.6.0](https://github.com/volcengine/OpenViking/releases/tag/v0.6.0)、[OpenClaw 2026.12.26](https://github.com/openclaw/openclaw/releases/tag/v2026.12.26) 和 [Karakeep 0.36.0](https://github.com/karakeep-app/karakeep/releases/tag/v0.36.0)。功能说明有些取自滚动更新的文档和主分支，实际安装要核对插件和客户端版本。这三个版本尚未一起运行过。

## 个人记忆

### 为什么值得先试 OpenViking

[OpenViking 主仓库](https://github.com/volcengine/OpenViking)（AGPL-3.0）把外部资料与从交流中提炼的记忆分开管理。目录可以有摘要，也可以继续读到文件内容。能接入现有代理，后续换助手仍可以保留这套资料。官方提供 Mac 桌面安装包，本次确认了服务端主仓库的许可，未独立确认桌面安装包全部源码的发布范围。

- **自己查。** 例如先打开一本书的批注文件，看这本书的所有标记，再跨书搜索同一个主题。需要“上周全部记录”时按目录和日期核对清单，不能只看相关性最高的几条。[目录操作](https://docs.openviking.ai/en/features/filesystem)和[工作台](https://docs.openviking.ai/zh/agents/openviking-desktop)已提供基础操作。
- **助手用。** [官方插件](https://github.com/volcengine/OpenViking/blob/main/examples/openclaw-plugin/README.md)在 OpenClaw 生成回答前提供背景，OpenClaw 仍管理会话历史。插件需要显式授予对话访问权。[检索结果](https://docs.openviking.ai/en/features/context-assembly)可以包含外部资料、个人偏好和经历。插件也会回传新消息。只希望查资料、不希望存对话时，要先检查采集设置，或只提供限定范围的读取工具。不同渠道即便是同一人也可能有不同发送者 ID，需测跨设备能否命中相同的私有资料。[集成行为与身份规则](https://docs.openviking.ai/zh/agents/openclaw)
- **可省下一套 Mac 同步程序。** [Desktop](https://docs.openviking.ai/zh/agents/openviking-desktop) 能监听选定目录，管理 Codex、Antigravity 等工具的本地资产。已在云端的网页、Git 来源可以另用 [资源导入和 Watch](https://docs.openviking.ai/zh/reference/api/resources)定期刷新。手工上传的快照不会自动跟踪原文件。导入任务接收成功后还要查处理状态。
- **可以先用更少的服务做对照。** [OpenClaw 自带的 Memory Core](https://docs.openclaw.ai/concepts/memory-builtin) 能索引额外的 Markdown 目录、搜中文、按配置增加向量检索。[Active Memory](https://docs.openclaw.ai/concepts/active-memory/how-it-works) 默认在普通检索没强命中且用户问及过去时才深入查找，调成 `always` 后在符合条件的交互轮次都尝试检索。若这条路径在同一组问题上已经足够好，且原始文件便于自己翻看，就能省去独立记忆服务。

### 我们平时接触的内容，具体怎么收

| 来源 | 能直接复用的部分 | 还差什么 |
| --- | --- | --- |
| 博客、课程网页、知乎、公众号、X、截图、纸质书照片 | [Karakeep 中国区应用](https://apps.apple.com/cn/app/karakeep-app/id6479258022) 可从分享菜单收藏。[项目提供](https://github.com/karakeep-app/karakeep)全文检索、图片 OCR、列表和网页归档 | [全文搜索依赖 Meilisearch，整页归档默认关闭](https://docs.karakeep.com/configuration/environment-variables/)。链接、可读正文、完整快照要分别检查。受登录或动态加载影响，未验证中文平台正文成功率。失败时仍可留链接、选中文字或截图 |
| Apple Books | [apple-books-export](https://github.com/denya/apple-books-export)（MIT）在 Mac 导出高亮、笔记、书签，可每本书一个 Markdown 文件 | 给导出加定时任务，只让授权书目进入同步目录。它提供批注，不能据此假定已有整本书正文 |
| Apple 备忘录、手记、Goodnotes | [apple-notes-exporter](https://github.com/kzaremski/apple-notes-exporter)（GPL-3.0）可按文件夹导出并增量更新。[手记](https://support.apple.com/en-ca/guide/iphone/iph4cad323fe/ios)可手动导出。[Goodnotes](https://support.goodnotes.com/hc/en-us/articles/7352786555279-How-to-Set-Up-Auto-Backup-in-Goodnotes) 支持 iOS/iPadOS 单向自动备份至 WebDAV 等位置 | 手记持续同步尚未确认。Goodnotes 要取能解析的文件，先验证手写中文。备忘录改名、删除后检查云端是否仍有旧副本 |
| B 站、YouTube、本地音视频 | [vid-transcript](https://github.com/JustChenk/vid-transcript)（MIT）能尝试取字幕，缺字幕时对可取得的音频本地转写，输出带时间戳的 Markdown | 限允许处理的内容。用真实来源核对字幕可用性、中文术语与时间戳，保留视频链接。视频收藏成功不能证明已经有逐字稿 |
| 随手说、随手写、语音日记 | [OpenClaw 语音消息](https://docs.openclaw.ai/nodes/audio)可转写。[grapeot/intake-skill](https://github.com/grapeot/intake-skill)（MIT）可把已同步到 Mac 的语音备忘录转成音频、转写与日报。偏好独立时间线可用 [Memos](https://github.com/usememos/memos)（MIT），有[自托管 MCP](https://usememos.com/docs/integrations/mcp)和[附件](https://usememos.com/docs/usage/attachments) | 区分“问助手一句”和“保存一条日记”。若要回听，原音与转写要能一起找回。Mac 离线时本地转录延后。Memos 接口可写，按账户和工具分权 |
| 个人 GitHub、主页、项目笔记 | [OpenViking](https://docs.openviking.ai/zh/reference/api/resources) 可导入 Git 和网页。要按需查文件、Issue 和 PR，可用 [GitHub 官方 MCP](https://github.com/github/github-mcp-server) 的[只读模式](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md) | 只接本人允许的仓库或目录。整库导入前排除密钥、科研代码、论文和实验数据。实时查询与长期留存分开授权 |
| Notion | [OpenClaw Knowledge 的 Notion 任务](https://docs.openclaw.ai/plugins/knowledge/scribes)可持续读本人创建或编辑的普通页面。需要同步数据库时，[WeKnora](https://github.com/Tencent/WeKnora/blob/main/website-docs/03-features/10-datasource.md) 支持按修改时间同步并检测删除 | 前者不含数据库行，不会把列表中消失的页面视为删除，同一网关的 Notion 身份共用。两条路径写入各自的知识库，要进入 OpenViking 还需转接 |
| 过去的 Codex、AGY 会话 | [OpenClaw](https://docs.openclaw.ai/nodes/session-catalogs) 可选择性导入 Codex 会话，再次导入同一条只追加新内容。[ai_session_export](https://github.com/grapeot/ai_session_export) 可将两类本地记录增量导出为 Markdown。[OpenViking Desktop](https://docs.openviking.ai/zh/agents/openviking-desktop) 也列出两种工具及选择同步入口 | 先用一段非科研会话核查覆盖范围、消息角色、附件和用户批注。导入副本不能恢复原工具的运行现场，撤销来源授权也不会删除既有副本 |

### 收藏和个人记忆怎样接起来

**先让助手按需查阅。** 在云端 OpenClaw 旁运行 [Karakeep 官方 MCP 服务](https://docs.karakeep.com/integrations/mcp/)，通过 [OpenClaw 的本地进程接口和工具过滤](https://docs.openclaw.ai/tools/mcp)连接，只开放[搜索、读书签、读正文和读划线](https://github.com/karakeep-app/karakeep/blob/main/apps/mcp/README.md)。Karakeep 自托管版文档要求用 API Key 运行本地服务进程，托管版的远程 OAuth 地址不能直接套用。把 MCP 服务进程和收藏库都放在云端，Mac 关机也能查收藏。此时助手已有按需取文的工具，是否主动调用由运行环境和模型决定。

**自动入库可先试配置。** [Karakeep 可以为列表生成带令牌的 RSS](https://docs.karakeep.com/integrations/rss-feeds/)，[OpenViking 支持网页订阅和定时刷新](https://docs.openviking.ai/zh/reference/api/resources)。公开文章可先拿一条测试能否解析该订阅地址并抓到正文。这个组合尚未验证，链接中有凭据，不能公开。RSS 不含纯文本笔记，也不能据此承诺同步划线和删除。

**需要更完整的同步时再写程序。** 只同步明确授权的私人列表。用[列表分页](https://docs.karakeep.com/api/get-list-bookmarks/)、[单条内容](https://docs.karakeep.com/api/get-bookmark/)和[划线接口](https://docs.karakeep.com/api/get-bookmark-highlights/)读取正文、批注与出处，通过 [OpenViking 资源接口](https://docs.openviking.ai/zh/reference/api/resources)提交，按人和书签 ID 对应到固定位置。正文未抓到时记录缺失，不能把标题当全文。更新时刷新该条记录，取消授权时停止读取并检查已导入副本和提炼出的记忆。列表筛选是同步程序的约束，不能当作 API Key 已被限制到该列表。若要求严格限制，只向助手开放过滤后的副本。

例如，手机把一篇课程案例分享给 Karakeep，自己下次能看完整文章和划线。之后只问助手“帮我给这个项目定一组 OKR”，观察它有没有自己找到案例、用其中的方法精简验收条件，以及能否指回相关段落。这个例子来自[已有调研](agent-memory-research-2026-12-30.md)，只能演示流程，正式测评另用未泄露答案的任务。

## 个人助手

**先试 OpenClaw，一人一套云端 Gateway，三端直接用现成客户端。** 官方分别提供了接续会话、Siri 启动连续对话和调用在线 Mac 的入口。Hermes Agent 是很接近的备选，尤其适合试外部记忆。若两人更希望共用一个网站、独立登录，LibreChat 更省事。

下列结论来自文档、代码与商店说明，尚未部署或真机验证。[OpenClaw](https://github.com/openclaw/openclaw/blob/main/LICENSE)、[Hermes Agent](https://github.com/NousResearch/hermes-agent/blob/main/LICENSE)、[LibreChat](https://github.com/LibreChat-AI/LibreChat/blob/main/LICENSE) 主仓库均为 MIT 许可。这里的接续指在自托管服务中打开同一段对话。切换模型保留聊天记录，不能据此推断原生 Codex、AGY 里正在运行的任务也能移交。

### 从 Mac 换到 iPhone 或 iPad，能否接着聊

| 项目 | 可直接使用的路径 | 要留意的限制 |
| --- | --- | --- |
| OpenClaw | [网页、移动端和终端](https://docs.openclaw.ai/concepts/session-attachment)选中云端同一会话，支持[会话内换模型](https://docs.openclaw.ai/concepts/models)。 | [官方 iOS 客户端](https://github.com/openclaw/openclaw/tree/main/apps/ios)已在[中国区 App Store](https://apps.apple.com/cn/app/openclaw/id6780396132)公开上架，无需 TestFlight。要求 iOS 或 iPadOS 26.2 起。 |
| Hermes Agent | [Desktop、Webapp、Mobile、CLI](https://hermesagent.com/docs/user-guide/desktop)连同一网关，能互相恢复会话。[切换模型](https://hermesagent.com/docs/guides/troubleshooting-agent-quality)后下一轮重读上下文。 | [官方分发说明](https://hermesagent.com/docs/user-guide/mobile)注明 iOS 不含中国大陆区。自托管可连自己的服务器，该区可先用 Webapp。 |
| LibreChat | 三端浏览器登录同一账号，[服务端按用户读取历史](https://github.com/LibreChat-AI/LibreChat/blob/main/api/server/routes/convos.js#L294)，[中途切模型](https://www.librechat.ai/docs/user_guides/models)保留旧消息。 | 适合以网页为主，语音设置须在[各浏览器分别开启](https://www.librechat.ai/docs/user_guides/voice)。 |

### 做菜时能否只叫一次 Siri

- **OpenClaw** 的 [Start Live Voice](https://docs.openclaw.ai/platforms/ios#start-live-voice-with-siri-or-shortcuts) 能打开当前聊天，进入[连续听说](https://docs.openclaw.ai/nodes/talk)。启动需保持前台，可能要求解锁，后台可能暂停。语音与文字共用历史，但[经网关中继或控制的实时通话](https://docs.openclaw.ai/nodes/talk/realtime-sessions)开始时最多带入最近 16 条，每条最多 800 个字符、合计 8,000 字节。换设备需重新启动通话。
- **Hermes** 的[官方应用说明](https://apps.apple.com/us/app/hermes-agent-by-nous-research/id6807440627)分别列出语音消息、免提实时通话、Siri 或快捷指令启动通话。仍需实测自托管时能否从锁屏直接进入指定会话。
- **LibreChat** 的[免提模式](https://www.librechat.ai/docs/user_guides/voice#talk-hands-free)首次点麦克风，读完回答自动再听，沉默 15 秒退出。做菜前可先打开，未找到直接用 Siri 启动的官方路径。

### 云端能否操作自己的 Mac，如何隔开两个人

**OpenClaw** 可把 [Mac 配成节点](https://docs.openclaw.ai/nodes)，授权后能控制桌面或[指定节点执行命令](https://docs.openclaw.ai/tools/exec)。Mac 离线时云端仍能聊天，访问本机要等重连。[一个 Gateway 属于同一信任边界](https://docs.openclaw.ai/gateway/security)，建议分开系统用户、网关、凭据、记忆库和设备配对。

**Hermes** 的 [Desktop](https://hermesagent.com/docs/user-guide/features/execution-on-this-computer) 能为远端助手授权本机文件与命令操作，需核对哪些对话具有该权限。尚未确认手机新开的会话能沿用桌面授权。[同一 Webapp 登录者共用聊天、记忆和终端](https://hermesagent.com/docs/user-guide/features/webapp-auth)，两人也应分实例。**LibreChat** 有[多用户权限](https://www.librechat.ai/docs/features/access_control)和 [Connect Your Computer](https://www.librechat.ai/docs/features/connect_your_computer)，可在指定 Mac 目录里操作文件和执行命令。该功能仍处早期，默认关闭，服务器还需配置 Code Interpreter 等依赖。

### 没有主动提醒时，谁会去查个人资料

OpenClaw 的 [Active Memory](https://docs.openclaw.ai/concepts/active-memory) 默认主要补查明确问及过去且普通召回不足的问题。配合 OpenViking 时已有[回复前检索](https://docs.openviking.ai/zh/agents/openclaw)，先单独验证，避免同一段话被重复加入。Hermes 可直接装 [OpenViking、Mem0 等插件](https://hermesagent.com/docs/user-guide/features/memory-providers)，每轮预取，一次启用一个外部提供方。LibreChat 会注入[已保存的用户记忆](https://www.librechat.ai/docs/configuration/librechat_yaml/object_structure/memory)，仅挂 MCP 工具仍取决于模型是否调用。

## 其他值得复用的项目

| 项目 | 什么情况下值得选 |
| --- | --- |
| [OpenClaw Knowledge](https://docs.openclaw.ai/plugins/knowledge) | 希望在助手里直接翻查事实、决定、关系、时间线和原件时，可用[自带界面](https://docs.openclaw.ai/plugins/knowledge/control-ui)。与 Memory Core 占用同一个记忆插件位置。[检索文档](https://docs.openclaw.ai/plugins/knowledge/retrieval)明确提示未分词中文可能漏掉部分匹配，且没有向量检索。[附件](https://docs.openclaw.ai/plugins/knowledge/evidence)会保留原件，仍需另做文字提取与转写，删引用不会删原件 |
| [OpenViking SuperAgent](https://github.com/volcengine/OpenViking/blob/main/superagent/README.md) | 如果喜欢在微信、飞书等聊天应用中让 Codex 操作电脑，它已经把消息入口、编码工具和 OpenViking 接起来。运行在本机时仍受开机状态影响。未查到和 OpenClaw 一样的 iOS 连续语音入口 |
| [Hindsight](https://github.com/hindsightai/hindsight)（MIT） | 想对比不同系统如何提炼对话中的偏好和经历，可试[现成 OpenClaw 插件](https://github.com/hindsightai/hindsight/blob/main/hindsight-integrations/openclaw/README.md)。它也占用记忆插件位置，支持每轮自动保存和召回。优先解决材料来源、授权和实际命中问题，不必一开始同时跑多个记忆引擎 |
| [WeKnora](https://github.com/Tencent/WeKnora)（[主项目 MIT](https://github.com/Tencent/WeKnora/blob/main/LICENSE)） | 当 Notion 数据库、RSS、飞书和文档问答占大头，可用其定时同步、文档解析、引用和 [MCP 服务](https://github.com/Tencent/WeKnora/blob/main/website-docs/03-features/08-mcp.md)。如用它管文档，先直接接助手，避免再维护一份相同的文档索引 |
| [grapeot 的 Context Infrastructure](https://github.com/grapeot/context-infrastructure) | 可借用每日观察、定期归纳、本人确认后才写入长期规则的工作方式。它的会话导出和语音处理可以单独用，见上表 |
| [Khoj](https://github.com/khoj-ai/khoj)（AGPL-3.0） | 自托管后可将文件、Notion、GitHub、问答与语音放在一起。主仓库已注明进入维护模式，适合对比体验，暂不作为首选 |

## 订阅、隐私和退出成本

**同一份订阅能覆盖哪些环节，取决于登录方式和账号权限。**

1. **普通对话。** [OpenAI 官方说明](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)允许符合资格的用户为支持的应用授权计划用量，受套餐和限额约束。此授权不会带来 ChatGPT 聊天历史。[OpenClaw](https://docs.openclaw.ai/providers/openai/authentication)还支持单独的 Codex 登录。使用 OpenViking 时，优先试它的 [OpenClaw 插件](https://docs.openviking.ai/zh/agents/openclaw)，保留助手自己的模型登录。OpenViking 的模型代理路径要求上游 API Key。
2. **Google。** [Google 官方 FAQ](https://antigravity.google/docs/faq/)列明 Google AI Ultra 可在支持的第三方应用中独立登录使用 Gemini。不能把 Antigravity 的权益或凭据直接挪给第三方。其他情况按 [Gemini API](https://docs.openclaw.ai/providers/google) 核算，不预设已有订阅覆盖。
3. **语音和记忆处理。** [OpenClaw 登录能力表](https://docs.openclaw.ai/providers/openai/authentication)区分了转录、实时语音、语音合成、向量化的可用凭据。仅用 Sign in with ChatGPT 不能覆盖这些项目。部分 Codex 账号和通话方式有额外能力。[自托管 OpenViking](https://github.com/volcengine/OpenViking) 需要配置向量模型和视觉语言模型，还要算服务器、存储和处理开销。不能承诺零增费。
4. **两人的隐私。** [OpenAI 个人账号](https://help.openai.com/en/articles/10471989-openai-account-sharing-policy)限本人使用，不把共用个人订阅作为两人方案。建议每人独立网关、模型身份、收藏账号与设备配对。[OpenViking](https://docs.openviking.ai/zh/concepts/multi-tenant-and-access) 同一账号的 `viking://resources` 默认共享，可分别建账号或用用户私有目录和独立密钥。只区分聊天发送者不够。采集、交给外部模型处理、授权助手读取分别决定。若共用主机，主机管理员仍可能接触存储和备份。

**换工具时保留什么。** 先保留原始文件、批注、录音、链接与来源日期，再给 [OpenViking 目录做导出](https://docs.openviking.ai/en/features/ovpack)、为 [OpenClaw 做可恢复备份](https://docs.openclaw.ai/install/backups)，并确认 [Karakeep 迁移范围](https://docs.karakeep.com/administration/server-migration/)。导出包和备份可能含明文私人资料或凭据，单独保护。实际换一个空环境恢复一条文章、一段录音和一段会话，才知道停用某项服务后还有哪些内容能用。

## 建议的试用顺序

先用少量虚构或经明确授权的非科研材料。优先看一个人能否方便地查回资料，以及助手是否在没有提醒时用对了它们。

1. **批注和笔记能否持续更新。** 各选一本书和一条笔记，修改后重跑，确认没有重复，原文可定位。Mac 离线后手机仍能查到已同步内容。撤销一条来源后查旧索引、摘要和对话提炼结果，记录还剩哪些副本。
2. **助手是否帮得更好。** 用同一模型、同一问题和独立新会话。让 OpenClaw 自带记忆与 OpenViking 使用相同的授权材料，比较两者的首次回答。按[已有评估说明](contextualization-evaluation.md)检查首份交付、是否减少补背景、是否错误套用旧信息。另设无个人资料对照，区分资料本身的作用和检索方式的作用。未实测前不报告提升率。
3. **跨端和双人隔离。** 在 Mac 讨论菜谱，调料偏好只存在个人资料里。锁屏、戴耳机叫一次 Siri，连续问两句，检查是否需要解锁、能否接上话、能否用对偏好。再从 iPad 换模型追问。用另一套账号验证不能查到前者的标题、内容、附件，也不能调用前者的电脑。
4. **只补观察到的缺口。** 优先补来源同步、授权、错误反馈和撤回处理。资料已有但助手总想不到，再调整召回。只有确认手机翻查材料或免手操作体验不够，才考虑写自己的入口。先不重做聊天、文件同步、检索引擎和远程执行。
