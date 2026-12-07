---
title: "Rove 是如何从零构建多 Agent 编排器的"
subtitle: "我们做出的五个反共识决策——首先聊聊为什么我们支持 ACP，却拒绝围绕它构建编排器。"
date: "2026-12-05"
slug: "how-rove-built-a-multi-agent-orchestrator"
cover: "/images/blog/how-rove-built-a-multi-agent-orchestrator/00-cover.jpg"
tags: ["agents", "orchestration", "rove"]
draft: false
---

**Rove**（[rove.run](https://rove.run) · [GitHub](https://github.com/Sma1lboy/rove)）是一个开源的终端工作区，能让你把 Claude Code、Codex、Copilot 等十几种 Coding Agent 并排跑起来——每个任务都有自己独立的目录和分支，并且在终端、桌面端、浏览器和手机上实时同步。

![Rove 在终端、桌面看板和手机聊天视图中实时运行。](/images/blog/how-rove-built-a-multi-agent-orchestrator/00-rove-surfaces.jpg)

到了 2026 年，几乎所有多 Agent 编程工具在立项时都有着同样的本能反应：在 Claude Code 和 Codex 前面套一层抽象，把所有通信都塞进 ACP 或 JSON-RPC 管道里，然后在最上面画一个光鲜亮丽的统一聊天界面。

**我们觉得这完全本末倒置了。**

当你真正每天在同一个代码库里同时跑五到十个 Coding Agent 时，真正棘手的根本不是聊天界面的气泡怎么画，也不是 Prompt 模板怎么写。真正让你头疼的是：终端不小心关掉，跑了 20 分钟的会话直接暴毙；两个 Agent 同时改一个文件，互相覆盖代码；某个执行任务的 Agent 遇到问题卡住，逼着你在不同窗口之间来回复制粘贴；还有的 Agent 分支上明明是 0 次提交，却大言不惭地汇报“已完成”。

从零构建 Rove 的过程，逼着我们做出了五个背离行业默认套路的“固执”决策。下面我们就来聊聊别人通常是怎么做的、为什么我们觉得那条路走不通，以及 Rove 最终是怎么实现的。

## 1. 我们支持 ACP——但依然拒绝围绕它做构建

眼下整个行业都在向 **ACP（Agent Client Protocol）** 和统一的 JSON-RPC 封装靠拢。这套叙事听起来很优雅：剥掉 Claude Code 和 Codex 原生的终端界面，把每个 Agent 都变成无头（Headless）的消息流，然后在自定义的聊天窗口里统一渲染出来。

但在实际工程中，这会带来两个我们坚决不愿踩的坑：

- **“最大公约数”陷阱：** Claude Code 和 Codex 每周都在发布新的交互特性——Plan 模式、内联 Diff 审批、斜杠命令、权限选择器、快捷键以及子 Agent 视图。一旦你把它们封装在 ACP 后面自己重画 UI，官方每次更新的特性都会立刻失效或直接消失，直到协议标准跟进、你再手动重新实现一遍为止。
- **二八精力陷阱：** 做好一个编排器本身就已经够难了。如果你把 80% 的研发时间都花在像素级复刻 Anthropic 和 OpenAI 的前端界面上，那你根本没精力去搞真正核心的脏活累活：崩溃后的进程保活、文件隔离、节点间的消息路由，以及合并前的 Diff 校验。

![ACP 作为无头 Agent 的桥梁很棒——但如果拿它当笼子去困住 Claude Code 和 Codex 这样的成熟产品，那就太糟糕了。](/images/blog/how-rove-built-a-multi-agent-orchestrator/01-acp-vs-real.jpg)

**我们的选择：把底层引擎的 CLI 当作成熟的完整产品，而不是裸 API。** Rove 将 Claude Code 和 Codex 原封不动地托管在真实的交互式终端里。不管 Anthropic 或 OpenAI 明天发布什么新功能，Rove 都能在第一时间直接用上。

没错，Rove _确实_ 内置了 ACP 适配器（`protocol = "acp"`）——但我们把它放在了它真正该待的位置：作为连接那些没有原生终端 UI 的无头 Agent 的薄桥接层，绝不让它变成挡在你和 Claude Code 或 Codex 之间的一堵墙。

## 2. UI 应该随时可弃，但 Agent 必须常驻不死

大多数多 Agent 应用喜欢把界面窗口、任务状态和正在运行的 Agent 进程全都打包进一个桌面端应用里。一旦 UI 卡死、SSH 连接断开，或者你为了更新应用重启了一下，所有正在改代码的 Agent 就会当场陪葬。

**我们的选择：将视图层、管理器（Manager）和会话运行器（Session Runner）拆分成三个独立的进程。**

![关掉终端、切到手机，或者在任务中途重启 Rove——独立的运行器都能让 Claude 和 Codex 保持存活。](/images/blog/how-rove-built-a-multi-agent-orchestrator/01-ownership.jpg)

- **视图终端（终端、浏览器、桌面应用、手机）：** 纯粹的展示窗口，本身不持有任何状态。合上笔记本的终端，打开网页端或手机端——你看到的依然是同一个实时运行的会话。
- **Rove Manager：** 负责管理你的任务列表、目录、分支、PR 检查和收件箱提醒。重启或升级 Rove 绝不会中断任何一个正在干活的 Agent。
- **常驻会话运行器（Always-On Session Runner）：** 一个独立的后台守护进程，专门托管活跃的 Claude Code 和 Codex 会话。它会给每个标签页分配固定地址，防止并发命令拉起重复实例，并以原子操作严格执行并发上限。

就算你的机器重启了，Rove 也会定期把屏幕快照落盘。重新打开任务时，它不仅能恢复终端的历史滚动记录，还能直接调用引擎自带的会话恢复功能，从中断的地方无缝接着跑。

## 3. 别动不动就上云端虚拟机——本地 Git 就足够给你四层清晰的隔离边界

当团队遇到并行 Agent 之间的文件冲突时，第一反应往往走两个极端：要么在同一个目录里硬着头皮裸奔（然后眼睁睁看着 Agent 互相覆盖代码），要么直接上笨重的云端微虚拟机（为了跑三个本地分支，去忍受冷启动延迟、文件同步的割裂感，还得掏云服务账单）。

**我们的选择：坚持本地优先（Local-First），把环境隔离做成明确的四级选项。**

![并行任务默认使用独立的目录副本；只有当你希望两个模型同时操作同一批文件时，才共享同一个目录。](/images/blog/how-rove-built-a-multi-agent-orchestrator/02-isolation.jpg)

1. **全新副本（New Copy，默认项）：** 每个并行任务都会分到一份完整的独立目录副本（基于 Git worktree）和专属分支。你可以同时启动三种方案——比如 2 个 Claude 会话加 1 个 Codex 会话——文件冲突的概率为零。
2. **带修改副本（Copy With Edits，任务中途分叉）：** 代码改了一半还没提交，突然想试一个激进的思路？Rove 会通过写时复制（Copy-on-Write）克隆当前目录，瞬间把你未提交的修改一并带过去。
3. **共享目录（Same Folder，摇人帮忙）：** 在完全相同的目录下打开第二个 Agent 会话——专门用来叫 Codex 进来 Review 或直接接管 Claude 还没提交的代码。
4. **仅分屏（Split Screen，纯布局）：** 切分终端窗口，方便在 Agent 旁边实时看日志、跑测试或者盯开发服务器。没有任何隔离，绝不用于派发改代码的任务。

就像对待 ACP 一样，当你确实需要一台用完即焚的远程机器，或者不想在自己的笔记本上跑非授信代码时，Rove _同样_ 支持远程 SSH 主机和 E2B 云沙箱（`rove machine sandbox new e2b`）——我们只是觉得，你不应该仅仅为了在自己的仓库里并行跑三个分支，就去承受冷启动延迟和云厂商的账单。

> **踩坑换来的 Worktree 教训：** Git worktree 隔离了工作区文件和分支，但它**不会**隔离 `git stash`——所有副本都共享 `.git/refs/stash` 下的同一个 stash 栈。如果两个并行 Agent 同时执行 stash，就会互相 pop 或 drop 掉对方的代码。所以在 Rove 里我们定了一条死规矩：并行 Agent 严禁使用 stash，所有保存操作一律直接 commit 到各自的分支上。

## 4. 别用 MCP 编排 Coding Agent——纯 CLI + Skill 才是正解

为了让 Agent 能够召唤队友，大多数编排器的做法是拉起一个 MCP Server，然后在每一轮对话里塞进 20 个工具的 Schema。对于没有终端环境的聊天机器人来说，这很合理；但对于本来就活在 Bash 里的 Coding Agent 来说，这就非常画蛇添足了。

用 MCP 的话，就算当前轮次根本不需要编排，你也得在每一轮交一笔固定 Token 税；而且每次调用都是一次孤立的往返请求；此外，通用的点对点通信 MCP 往往只能跟匿名进程对话，无法关联到具体被追踪的任务上。

**我们的选择：纯 CLI + 按需加载的 Skill 指南——专门针对模型容易搞错 Shell 参数的痛点做了工程优化。**

![零前置 Schema 税、单次 Shell 调用实现 Unix 管道扇出，以及直接告诉 Agent 该怎么重试的智能报错。](/images/blog/how-rove-built-a-multi-agent-orchestrator/03-cli-skill.jpg)

- **零门槛接入 + 共享团队笔记（Team Notes）：** 任何终端 Agent 都能开箱即用。每个会话不仅会自动继承自身的 Task ID，还会自动拿到之前 Agent 留下的仓库级简短**团队笔记**（比如某个不稳定的测试、必须加上的构建参数），避免新启动的 Agent 在同一个坑里摔两次。
- **单次调用的 Unix 管道：** 只需要一次 Shell 调用，Agent 就能跑完 `git diff`、用 `jq` 解析结果，并一口气拉起三个并行任务。包含代码块或反引号的复杂 Prompt 直接走标准输入（`--prompt-file -`），彻底杜绝 Shell 引号转义引发的惨案。
- **自带修复指南的报错机制：** 当模型猜错命令行参数时，Rove 不会只抛出一串让人摸不着头脑的报错，而是提供内置的命令指南，并返回结构化的错误信息——里面既写明了_为什么错_，也直接给出了下一步该运行的_完整正确命令_。

```bash
# Run 2 Claude sessions and 1 Codex session in separate folders on the same fix
rove api add --repo "$PWD" --agents claude:2,codex:1 \
  --prompt "Fix the flaky reconnect loop and commit when tests pass."

# Pass a follow-up containing backticks or quotes safely via stdin
rove api send --task-id "$TARGET" --expect-report --prompt-file - <<'EOF'
Check `prompt-queue.ts` and reply with your branch name and test results.
EOF
```

## 5. 别让人类当传话筒——也绝不轻信没有证据的“已完成”

在真实世界里，有两个隐形杀手最容易毁掉多 Agent 工作流：

1. **传话筒瓶颈：** 如果子 Agent 只能向单一的主管节点返回最终结果，那么一旦遇到需要确认细节的问题，就只能被迫停工、生成总结、再发起一轮全新的往返调用——更糟糕的情况下，只能逼着人类在几个窗口之间充当人肉复制粘贴机。
2. **礼貌的谎言与静默卡死：** Agent 经常情绪饱满地向你汇报“所有测试均已通过，任务完成！”，结果一行代码都没 commit；或者干脆在执行中途悄无声息地卡死，连个报错都没有。

**我们的选择：Agent 之间直接点对点通信、硬性的完成度校验，以及绝不维护第二套冗余的聊天数据库。**

![Agent 之间无需中转直接对话、队友忙碌时自动排队、0 提交谎报“完成”时直接拦截，以及静默卡死时触发收件箱告警。](/images/blog/how-rove-built-a-multi-agent-orchestrator/04-peer-delivery.jpg)

- **点对点直连通信 + 排队等待队列：** 每个运行中的 Agent 都有一个固定地址。Agent A 可以直接给 Agent B 发消息（消息里自带回复命令）——需要共享截图或日志时，直接传本地文件路径就行。如果 B 正忙着跑测试，Rove 会把消息暂存在队列里，等 B 当前这一轮执行完毕后再干净利落地投递过去。
- **完成度证明（Proof of completion）：** 当一个任务需要汇报结果时，Rove 会端到端追踪交付状态。分支上 0 次提交就敢声称“已完成”的操作会被当场打回。进程崩溃或静默超过 10 分钟，会在你的收件箱里拉响告警。真正需要人类拍板决策的问题，会以整洁的问答卡片形式呈现在收件箱里，而不是淹没在终端的滚动日志中。

![不建冗余的聊天数据库——磁盘上的文件就是唯一真相，靠 Diff 和 CI 决出胜负，每轮对话的自动保存点让你随时回滚。](/images/blog/how-rove-built-a-multi-agent-orchestrator/05-handoff-landing.jpg)

- **切换模型无需自建第二套数据库：** 切同款模型？直接调用原生的 Session Fork，保持 Prompt 缓存温热。从 Claude 切到 Codex？保持 Claude 窗口开着，在同一个目录下启动 Codex，给它挂载一个指向 Claude 聊天记录和近期摘要的只读链接；一旦文件内容和旧聊天记录对不上，永远以**磁盘上的实际文件**作为唯一真相（Source of Truth）。
- **先验证，再合并回 `main`：** Agent 写的总结只是它的“一面之词”，不是证据。Rove 会在同一个视图下横向对比所有并行分支的真实 Git Diff 和 GitHub CI 检查结果，并在每一轮操作后自动打下文件保存点（Savepoint），让你无需改动分支历史就能随时回滚失误操作，最终把真正通过验证的胜出方案干净地合并回 `main`。

## 五个核心决策一览

- **ACP 封装 vs. 真实终端：** 原汁原味托管真实的 Claude Code 和 Codex 终端；把 ACP 留在它该在的位置，仅作为无头 Agent 的薄桥接层。
- **单体桌面应用 vs. 三进程分离：** 随时关窗口或重启 Rove 都不怕；磁盘快照让会话在机器重启后依然能够恢复。
- **单目录裸奔或云端虚拟机 vs. 本地四级隔离：** 全新副本、带修改副本、共享目录、仅分屏（外加可选的 SSH/E2B 沙箱用于远程执行）；用分支 commit 代替 `git stash`。
- **20 个 MCP Schema vs. 纯 CLI + Skill：** 零前置 Schema 税、原生支持 Unix 管道、共享团队笔记，以及直接返回修复命令的智能报错。
- **传话筒中转 + 轻信“已完成” vs. 点对点直连 + 结果验证：** 节点直接通信、忙碌自动排队、0 提交直接打回、10 分钟静默告警，以及经过 Diff 和 CI 双重验证的代码合并。

## 接下来我们要补齐的三个细节

鲜明的技术立场也会让我们自己身上的短板变得一目了然。我们的待办列表上接下来要推进三个小升级：

1. **将排队等待队列持久化到磁盘：** 目前排队中的 Prompt 还保存在 Rove Manager 的内存里，重启 Rove 会导致队列丢失。把它们和任务报告、收件箱问题一起落盘持久化，就能彻底补上这个缺口。
2. **切回原模型时自动同步缺失的对话轮次：** 如果你从 Codex 切到 Claude 聊了两轮，又切回依然开着的 Codex 标签页，系统会自动把缺失的那两轮增量同步过去——这样既能让 Codex 的 Prompt 缓存保持温热，又不需要为此专门建第二套聊天数据库。
3. **自动重试后丢弃迟到的旧报告：** 随着定时任务引入自动重试机制，直接拒收来自旧尝试轮次的过期报告，可以确保某个慢吞吞醒来的旧 Worker 绝不会覆盖掉新任务的结果。

如果你也想在终端、浏览器、桌面端或手机上同时跑真实的 Claude Code 和 Codex 会话——而且不想放弃它们原生的交互界面——欢迎试试 [rove.run](https://rove.run)（MIT 开源仓库：[github.com/Sma1lboy/rove](https://github.com/Sma1lboy/rove)）。
