---
title: "别把 Coding Agent 塞进沙箱——让它外接沙箱跑"
subtitle: "把原生 Harness 和密钥留在轻量的 Agent Host 上，把云端沙箱当成干净、零密钥的计算节点。"
date: "2026-12-06"
slug: "run-coding-agents-with-a-sandbox"
cover: "/images/blog/run-coding-agents-with-a-sandbox/00-cover.jpg"
tags: ["agents", "sandboxes", "architecture"]
draft: false
---

**别再把你的 Coding Agent 塞进沙箱里了。**

现在想结合云端沙箱跑 Coding Agent，你基本只能在这两个烂选项里二选一：

- **把 `claude` 或 `codex` 塞进沙箱里**（E2B / Daytona / Modal 的默认模板）：无头容器（Headless Container）没法调起浏览器登录。你要么得按 Token 交昂贵的 API 账单（`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`）——这对已经开了 Pro/Max 订阅的个人开发者来说根本不现实；要么就得把订阅账号的 OAuth Token（`CLAUDE_CODE_OAUTH_TOKEN` / `~/.codex/auth.json`）塞进 IP 频繁轮换的 AWS/GCP/Azure 机房里，不仅有密钥泄露和 Agent 被 OOM 杀掉的风险，还随时可能触发风控导致**账号秒封（违反 TOS）**。
- **把 Agent 挪到沙箱外当成单纯的 Tool Caller**（LangChain / AI SDK 模式）：密钥确实留在外面了，*但*你等于直接废掉了 Claude Code 和 Codex，只能自己重写一套能力大打折扣的自定义 Agent 循环——而且照样得自带密钥（BYOK）按 Token 付 API 账单。

其实还有第三条几乎没人走的路：**把未经魔改的原生 Harness 留在沙箱外的一个轻量级 Agent Host 上，把沙箱纯粹当成干净、零密钥的计算节点（Compute Pod）。**

**让 Agent *外接*沙箱跑，而不是塞*进*沙箱里跑。**

![左图：Agent 塞进沙箱内部，处于同一个爆炸半径——OOM 会直接干掉 Agent 并暴露密钥。右图：Agent 外接沙箱运行，Host 保持存活与安全锁定，计算节点用完即弃。](/images/blog/run-coding-agents-with-a-sandbox/01-cutaway.jpg)

## 1. 把 Agent“塞进沙箱”的三大死穴

![将 Coding Agent 与执行沙箱强耦合的三种架构级故障模式。](/images/blog/run-coding-agents-with-a-sandbox/02-fig01.jpg)

1. **RSI（递归自我改进）已经把模型和原生 Harness 深度绑定了。** Claude Code 和 Codex 每周都在和底座模型协同演进。开发者习惯根据具体任务混用不同的原生 Harness，并挂上自己的 Skills 和订阅账号。把 Agent 固化进沙箱镜像，要么让你永远落后于每周的版本迭代，要么只能被迫用云厂商提供的阉割版套壳。
2. **密钥泄露与订阅封号。** 把 Agent 放进不可信的容器里，你的各类密钥或 `GH_TOKEN` 就直接和 `npm install` 以及不可信的 PR 躺在一起。如果你尝试从临时分配的 AWS/GCP/Azure 沙箱机房 IP 登录个人的 Claude Pro/Max 或 ChatGPT Plus/Pro 订阅账号，平台的自动反滥用风控会直接标记甚至封禁你的账号（喜提 `claude.ai/restricted` 或吊销 OAuth）。
3. **小规格沙箱发生 OOM 时会把 Agent 一起干掉。** 轻量级云沙箱的初始可用内存通常只有 ~470 MB 左右。一旦编译构建或测试进程内存飙升，内核的 OOM Killer 会把 Agent 连同构建进程一起冻结或杀掉——连个报错都回不来，整个任务直接无限期卡死。

> 把 Agent 留在沙箱外面，计算节点挂了就只是一行错误码而已。Agent Host 依然活着，检测到断连后直接销毁旧节点，重新拉起一个干净的新沙箱继续跑。

## 2. 本地与云端同构的一套架构

Agent 本身其实几乎不占什么机器资源——真正吃磁盘、撑爆内存的是*工作区*（`node_modules`、编译产物、测试进程）。只要把轻量、可信的 **Agent Host** 和用完即弃的**计算沙箱**拆开，本地和云端就变成了完全一致的同一套系统。

![本地和云端共享完全相同的拓扑结构：唯一变化的是那个轻量、可信的 Agent Host 所在的位置。](/images/blog/run-coding-agents-with-a-sandbox/03-fig02.jpg)

**本地 Host（最适合用个人订阅的独立开发者）。** 原生的 `claude` 和 `codex` CLI 留在你自己的笔记本上——直接用家里或办公室的稳定 IP，通过你现有的 Pro/Max/Plus 订阅完成认证，无缝复用本地 IDE 和 Skills——而把吃资源的编译构建、文件存储和不可信 PR 统统扔进云端沙箱里跑。这就是 [Rove](https://rove.run) 中 `--sandbox e2b` 和 `--workspace-on` 的工作方式：远端沙箱里零引擎、零 Token，就算节点在编译中途挂掉，你本地的 Agent 也毫发无损。

```bash
# Agent & subscription stay on your laptop; files and builds run in E2B
rove api add --sandbox e2b --repo sma1lboy/rove \
  --prompt "Reproduce the flaky test, fix it, and commit when green."
```

**云端 Host（适合 7×24 小时无人值守与团队协作）。** 反对把 Agent 放在沙箱外的常见理由是网络延迟。在本地跑时，用几十毫秒的延迟换取原生 Harness 体验、零封号风险和零密钥泄露，这笔账怎么算都划算。而对于 7×24 小时运行的云端工作流（使用正规 API Key 或企业级认证），只需要把那个**轻量且严格锁定的 Host 容器**挪到云端，和 **N 个临时计算沙箱**放在同一个 VPC 下——工具调用延迟直接降到 `<1 ms`，所有凭证集中锁在一个地方，不再散落到 N 个 Worker 容器里，计算节点也能安全地缩容到零或者随便 OOM。

## 3. 云沙箱平台：请守好自己的边界

**纯粹的沙箱基础设施（比如 E2B、Daytona 和 Modal）把边界划得很清楚——反倒是那些强行捆绑三流自研 Coding Harness、还要求用户自带（BYOK）裸 API Key 的云平台，完全把路走反了。**

![清晰的三层解耦：模型厂商负责原生 Harness，本地 IDE/工作区负责编辑与编排，沙箱负责隔离的算力与存储。](/images/blog/run-coding-agents-with-a-sandbox/04-fig03.jpg)

当一个平台非要用闭源的 Coding Agent 和 Web IDE 把自己的沙箱包起来时，用户会吃三重亏：效果远不如经过 RSI 原生训练的官方 CLI、放着现成的订阅不用却要付昂贵的 BYOK API 账单，以及不得不把裸密钥塞进容器里。

一个优秀的沙箱，本职工作其实非常明确：

- **核心能力：** 秒级启动的隔离算力与存储，随时挂掉不留脏状态，闲置即停止计费。
- **真正的加分项：** 丝滑的远程仓库连接、极速 Clone，以及预热的依赖快照（Snapshot）。
- **别去碰的：** Coding Harness 和 IDE——你本地的 IDE 处理代码编辑和 Diff 的体验，早就秒杀任何浏览器套壳了。

## 下一步我们要继续收紧的环节

1. **Host 端凭证代理（Credential Proxy）：** 目前 Rove 默认不会向 E2B 沙箱传递任何 GitHub Token（需要通过 `rove machine sandbox github allow` 手动开启）。下一步把私有仓库的 Git 认证移到 Host 端代理，或者改用极短生命周期（Short-TTL）的受限 Token，就能彻底堵上最后一个密钥暴露缺口。
2. **预热快照（Pre-warmed Snapshots）：** 目前拉起全新沙箱加上 Clone 代码大约需要 30–45 秒；接入云厂商的快照机制后，挂掉重拉一个新节点几乎是秒级无感的。
3. **一行命令部署 Cloud Host：** 把完全相同的 Rove Daemon 和原生 Harness 打包进一个安全锁定的云端容器里，工作流零改动直接上云。

让沙箱回归纯粹的好沙箱。让你的原生 Agent **外接**沙箱跑，永远别塞**进**沙箱里——[rove.run](https://rove.run)（[GitHub](https://github.com/Sma1lboy/rove)）。
