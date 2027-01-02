# Personal Memory

Personal Memory 让你在手机、平板和电脑上继续同一段 Codex 对话。你可以随手记下想法、上传资料和搜索原文，助手也可以在回答问题时查阅这些资料。

## 项目文档

| 文档 | 内容 |
| --- | --- |
| [技术决策](docs/technical-decisions.md) | 为什么用 Codex 主会话，个人文件、会话状态和后台任务如何组织 |
| [个人上下文评估](docs/contextualization-evaluation.md) | 如何判断助手是否用对了个人背景、减少了重复交代 |
| [Agent 如何发现并利用个人上下文](docs/agent-memory-research-2026-12-30.md) | 资料索引、原文检索和主动查阅的研究依据 |
| [个人记忆与助手的开源选型调研](docs/open-source-research-2027-01-01.md) | 调研过的工具、可复用能力和待验证的限制 |
| [参考资料](docs/references.md) | Home Repo、Context Infrastructure 和工具接入资料 |
| [术语表](GLOSSARY.md) | 个人空间、记录与主动使用的含义 |

技术决策包含规划中的能力。带日期的调研记录保留了当时比较的方案。当前实现使用 React、Node.js、SQLite 和 Codex App Server，云端入口通过 HTTPS 提供设备配对和通行密钥登录。

## 本地运行

准备 Node.js 22.13 或更高版本、Git 和 Codex CLI。使用自己的 ChatGPT 账号登录 Codex 后，在仓库根目录执行以下命令。

```sh
cd src
npm ci
npm start
```

打开 [本机 Home](http://127.0.0.1:4317/)。在 `src/` 中运行 `npm test` 可用临时工作区和模拟会话执行测试。

## 文件与隐私

应用代码和测试在 [src/](src/)，项目文档在 [docs/](docs/)。本地运行时，个人资料和对话归档默认保存在 `home/`，数据库和配对状态保存在 `.memory/`。可用 `HOME_APP_DATA` 指定这两个目录的父目录。

当前主分支只收录可公开的项目文档。私人产品定义、访谈原文、评估题面和评分依据留在本机，个人工作区与登录凭据也不随代码发布。
