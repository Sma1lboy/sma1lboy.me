---
title: "Don't Run Coding Agents In a Sandbox — Run Them With One"
subtitle: "Keep native harnesses and credentials on one thin Agent Host. Treat cloud sandboxes as clean, zero-secret compute pods."
date: "2026-12-06"
slug: "run-coding-agents-with-a-sandbox"
cover: "/images/blog/run-coding-agents-with-a-sandbox/00-cover.jpg"
tags: ["agents", "sandboxes", "architecture"]
draft: false
---

**Stop putting your coding agent inside the sandbox.**

Today, running coding agents with cloud sandboxes forces you into two bad choices:

- **Put `claude` or `codex` inside the sandbox** (the default E2B / Daytona / Modal template): headless containers have no browser login. You either pay steep per-token API bills (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`) — a non-starter for individual developers on Pro/Max subscriptions — or you stuff your subscription OAuth token (`CLAUDE_CODE_OAUTH_TOKEN` / `~/.codex/auth.json`) into rotating AWS/GCP/Azure datacenter IPs, risking **instant account holds and TOS bans** on top of leaking keys and OOM-killing the agent.
- **Move the agent outside as a tool caller** (the LangChain / AI SDK pattern): your keys stay outside, _but_ you throw away Claude Code and Codex and rewrite a weaker custom agent loop — still paying per-token BYOK API bills.

There is a third path almost nobody builds: **keep unmodified native harnesses outside the sandbox on one thin Agent Host, and treat sandboxes as clean, zero-secret compute pods.**

**Run the agent _with_ the sandbox, not _in_ it.**

![Left: Agent IN the sandbox shares one blast zone — OOM kills the agent and exposes keys. Right: Agent WITH the sandbox keeps the Host alive and locked while compute pods stay disposable.](/images/blog/run-coding-agents-with-a-sandbox/01-cutaway.jpg)

## 1. Three Ways "In the Sandbox" Breaks

![Three structural failure modes of coupling the coding agent inside the execution sandbox.](/images/blog/run-coding-agents-with-a-sandbox/02-fig01.jpg)

1. **RSI fused models with their native harnesses.** Claude Code and Codex co-evolve with their models every week. Developers mix native harnesses per job with their own skills and subscriptions. Baking agents into sandbox images traps you behind weekly updates — or forces a vendor's weaker wrapper.
2. **Credentials & subscription bans.** Put the agent inside an untrusted container and your keys or `GH_TOKEN` sit right next to `npm install` and untrusted PRs. Try logging into a personal Claude Pro/Max or ChatGPT Plus/Pro subscription from ephemeral AWS/GCP/Azure sandbox IPs, and automated anti-abuse filters flag or ban your account (`claude.ai/restricted` / revoked OAuth).
3. **Small sandboxes OOM-kill the agent itself.** A lightweight cloud sandbox starts around ~470 MB of RAM. When a build or test runner spikes memory, the OOM killer freezes or kills the agent alongside the build — no error returns, and the task hangs forever.

> Keep the agent outside the sandbox and a dead compute pod is just an error code. The Host stays alive, detects the drop, kills the pod, and spins up a fresh one.

## 2. One Architecture for Local and Cloud

The agent itself barely touches your machine — the _workspace_ (`node_modules`, builds, tests) is what eats disk and spikes RAM. Separate the thin, trusted **Agent Host** from disposable **Compute Sandboxes**, and local and cloud become the exact same system.

![Local and cloud share the exact same topology: only the location of the tiny trusted Agent Host changes.](/images/blog/run-coding-agents-with-a-sandbox/03-fig02.jpg)

**Local Host (best for solo devs on subscriptions).** Your native `claude` and `codex` CLIs stay on your laptop — authenticating cleanly from your own stable home/office IP with your existing Pro/Max/Plus subscription, local IDE, and skills — while heavy builds, storage, and untrusted PRs run in cloud sandboxes. That's how `--sandbox e2b` and `--workspace-on` work in [Rove](https://rove.run): zero engines or tokens inside the remote box, and if the pod dies mid-build, your local agent stays alive.

```bash
# Agent & subscription stay on your laptop; files and builds run in E2B
rove api add --sandbox e2b --repo sma1lboy/rove \
  --prompt "Reproduce the flaky test, fix it, and commit when green."
```

**Cloud Host (for 24/7 autonomous & team runs).** The usual knock against keeping the agent outside is network latency. Locally, a few dozen milliseconds is an easy trade for native harnesses, zero bans, and zero leaked keys. For 24/7 cloud workflows (running on proper API keys or enterprise auth), move that **one tiny locked Host container** into the same VPC as **N ephemeral compute sandboxes** — tool latency drops under `<1 ms`, credentials stay vaulted in one place instead of sprayed across N worker containers, and compute pods scale to zero or OOM safely.

## 3. Cloud Sandbox Platforms: Stay in Your Lane

**Pure sandbox infra (like E2B, Daytona, and Modal) gets the boundary right — cloud platforms bundling a mediocre coding harness and demanding BYOK raw API keys get it backwards.**

![The clean three-layer split: model labs own harnesses, local IDEs/workspaces own editing and orchestration, sandboxes own isolated compute and storage.](/images/blog/run-coding-agents-with-a-sandbox/04-fig03.jpg)

When a platform wraps its sandboxes in a proprietary coding agent and web IDE, users lose three ways: worse quality than native RSI-trained CLIs, steeper BYOK API bills instead of existing subscriptions, and raw keys inside the container.

A great sandbox already has a clear job:

- **Core:** fast-boot isolated compute and storage that can die cleanly, with billing that stops on idle.
- **Real extras:** seamless remote repo connect, instant cloning, and pre-warmed dependency snapshots.
- **Leave alone:** the coding harness and the IDE — your local IDE already handles editing and diffs better than any browser wrapper.

## What We're Tightening Next

1. **Host-side Credential Proxy:** Today Rove passes zero GitHub tokens into E2B sandboxes by default (opt-in via `rove machine sandbox github allow`). Moving private git auth to a Host-side proxy or short-TTL scoped tokens closes the last secret gap.
2. **Pre-warmed snapshots:** Fresh sandbox boot + clone takes 30–45s today; provider snapshots make swapping a dead pod feel instant.
3. **One-command Cloud Host:** Same Rove daemon + native harnesses in one locked cloud container, zero workflow change.

Let sandboxes be great sandboxes. Run your native agents **with** them, never **in** them — [rove.run](https://rove.run) ([GitHub](https://github.com/Sma1lboy/rove)).
