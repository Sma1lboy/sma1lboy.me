---
title: "How Rove Built a Multi-Agent Orchestrator from Scratch"
subtitle: "Five contrarian bets we made — starting with why we support ACP, yet refuse to build our orchestrator around it."
date: "2026-12-05"
slug: "how-rove-built-a-multi-agent-orchestrator"
cover: "/images/blog/how-rove-built-a-multi-agent-orchestrator/00-cover.jpg"
tags: ["agents", "orchestration", "rove"]
draft: false
---

**Rove** ([rove.run](https://rove.run) · [GitHub](https://github.com/Sma1lboy/rove)) is an open-source workspace for your terminal that puts Claude Code, Codex, Copilot, and a dozen other coding agents side by side — each task in its own folder and branch, live across your terminal, desktop app, browser, and phone.

![Rove running live across your terminal, desktop Kanban board, and phone chat view.](/images/blog/how-rove-built-a-multi-agent-orchestrator/00-rove-surfaces.jpg)

Almost every multi-agent coding tool built in 2026 starts with the same instinct: put an abstraction layer in front of Claude Code and Codex, pipe everything through ACP or JSON-RPC, and draw a shiny new unified chat UI on top.

**We think that's backwards.**

Once you actually run five or ten coding agents on the same repo every day, the hard problems aren't chat bubbles or prompt templates. Your terminal closes and kills a 20-minute session. Two agents edit the same file and clobber each other. A worker hits a question and forces you to copy-paste between windows. Another worker claims "done" on an empty branch with zero commits.

Building Rove from scratch forced us to make five opinionated bets that go against the default playbook. Here is what everyone else does, why we think it breaks, and how we built Rove instead.

## 1. We Support ACP — and Still Refuse to Build Around It

Right now the industry is converging on **ACP (Agent Client Protocol)** and unified JSON-RPC wrappers. The pitch sounds clean: strip away Claude Code's and Codex's own terminal interfaces, turn every agent into a headless message stream, and render all of them inside one custom chat window.

In practice, that creates two traps we refused to walk into:

- **The lowest-common-denominator trap:** Claude Code and Codex ship new interactive features every week — plan mode, inline diff approvals, slash commands, permission pickers, keyboard shortcuts, and subagent views. The second you wrap them behind ACP and redraw the UI yourself, every new official feature breaks or disappears until the protocol catches up and you re-implement it by hand.
- **The 80/20 focus trap:** Building a good orchestrator is hard enough already. If you spend 80% of your engineering time cloning Anthropic's and OpenAI's frontend, you have almost nothing left for the real work: keeping processes alive across crashes, isolating files, routing peer messages, and verifying diffs before merging.

![ACP is great as a bridge for headless agents — terrible as a cage around finished products like Claude Code and Codex.](/images/blog/how-rove-built-a-multi-agent-orchestrator/01-acp-vs-real.jpg)

**Our bet: treat engine CLIs as finished products, not raw APIs.** Rove hosts Claude Code and Codex inside real interactive terminals, untouched. Whatever Anthropic or OpenAI ships tomorrow works in Rove on day zero.

And yes, Rove _does_ ship an ACP adapter (`protocol = "acp"`) — right where it belongs: as a thin bridge for headless agents that don't have a terminal UI of their own, never as a wall between you and Claude Code or Codex.

## 2. Your UI Should Be Disposable; Your Agents Shouldn't Be

Most multi-agent apps pack the window, task state, and running agent processes into one desktop app. When the UI freezes, your SSH session drops, or you restart to update the app, every active agent dies mid-edit.

**Our bet: split screens, manager, and session runner into three separate processes.**

![Close your terminal, switch to your phone, or restart Rove mid-task — the separate runner keeps Claude and Codex alive.](/images/blog/how-rove-built-a-multi-agent-orchestrator/01-ownership.jpg)

- **Your screens (Terminal, Browser, Desktop App, Phone):** Pure windows with zero owned state. Close your laptop terminal and open the web or phone view — you're looking at the exact same live sessions.
- **Rove Manager:** Owns your task list, folders, branches, PR checks, and inbox alerts. Restarting or upgrading Rove never stops a single running agent.
- **Always-On Session Runner:** A separate background process that owns the live Claude Code and Codex sessions, gives every tab a fixed address so concurrent commands can't spawn duplicates, and enforces hard concurrency caps atomically.

Even if your machine reboots, Rove periodically saves screen backups to disk. Reopen a task and it restores your terminal scrollback and resumes the engine's saved conversation right where it stopped.

## 3. Stop Reaching for Cloud VMs — Local Git Already Gives You Four Clean Boundaries

When teams hit file conflicts between parallel agents, the reflex is either to wing it in one directory (and watch agents overwrite each other) or jump straight to heavy cloud microVMs (and eat cold-start lag, sync friction, and cloud bills just to run three local branches).

**Our bet: stay local-first and make isolation an explicit 4-level choice.**

![Default to a separate folder copy for parallel work; share one folder only when you want two models on the exact same files.](/images/blog/how-rove-built-a-multi-agent-orchestrator/02-isolation.jpg)

1. **New Copy (the default):** Every parallel task gets its own full folder copy (a Git worktree) and its own branch. Launch three approaches at once — or 2 Claude sessions + 1 Codex session — with zero chance of file collisions.
2. **Copy With Edits (fork mid-task):** Already half-done with unsaved edits and want to try a risky tangent? Rove clones the folder via copy-on-write so your uncommitted files come along instantly.
3. **Same Folder (bring in a helper):** Opens a second agent chat in the exact same directory — built for calling Codex in to review or take over Claude's uncommitted code.
4. **Split Screen (layout only):** Divides your terminal to watch logs, tests, or a dev server next to the agent. Zero isolation, never used for delegating code changes.

And just like ACP, Rove _does_ support remote SSH machines and E2B cloud sandboxes (`rove machine sandbox new e2b`) when you actually want a throwaway remote machine or untrusted code off your laptop — you just shouldn't pay cold-start lag and a cloud bill just to run three parallel branches on your own repo.

> **Hard-Won Worktree Lesson:** Git worktrees isolate files and branches, but they do **not** isolate `git stash` — every copy shares the same stash stack in `.git/refs/stash`. Two parallel agents stashing at once will pop or drop each other's work. Our rule in Rove: parallel agents never stash; commit to your branch instead.

## 4. Don't Use MCP to Orchestrate Coding Agents — Plain CLI + Skill Wins

To let an agent summon teammates, most orchestrators spin up an MCP server and inject 20 tool schemas into every turn. That makes sense for a chatbot without a terminal — it makes much less sense for coding agents that already live in Bash.

With MCP, you pay a token tax on every turn even when no orchestration happens, every call is an isolated round-trip, and generic peer-messaging MCPs talk to anonymous processes rather than tracked tasks.

**Our bet: plain CLI + an on-demand Skill guide — engineered so models stop tripping over shell flags.**

![Zero upfront schema tax, Unix pipeline fan-out in one shell call, and smart errors that tell the agent the exact fix to retry.](/images/blog/how-rove-built-a-multi-agent-orchestrator/03-cli-skill.jpg)

- **Zero-friction onboarding + shared Team Notes:** Any terminal agent works on day one. Every session inherits its own task ID automatically, plus short repo-level **Team Notes** filed by earlier agents (a flaky test, a required build flag) so new workers don't hit the same wall twice.
- **One-shot Unix pipelines:** In a single shell call, an agent can run `git diff`, parse it with `jq`, and launch three parallel attempts. Complex prompts with code blocks or backticks flow through stdin (`--prompt-file -`) so shell quoting never mangles them.
- **Errors that teach recovery:** Instead of failing cryptically when a model guesses a flag wrong, Rove exposes a built-in command guide and returns structured errors carrying both _why_ and the _exact command_ to run next.

```bash
# Run 2 Claude sessions and 1 Codex session in separate folders on the same fix
rove api add --repo "$PWD" --agents claude:2,codex:1 \
  --prompt "Fix the flaky reconnect loop and commit when tests pass."

# Pass a follow-up containing backticks or quotes safely via stdin
rove api send --task-id "$TARGET" --expect-report --prompt-file - <<'EOF'
Check `prompt-queue.ts` and reply with your branch name and test results.
EOF
```

## 5. Never Make Humans Play Telephone — and Never Trust "Done" Without Proof

Two silent killers ruin multi-agent workflows in the real world:

1. **The relay bottleneck:** If sub-agents can only return a final value to one manager, every clarifying question forces a stop, a summary, and a brand-new round-trip — or worse, makes the human copy-paste answers between windows.
2. **Polite lies and silent hangs:** Agents routinely report "All tests pass, done!" while forgetting to commit a single line, or freeze halfway through a turn with no error.

**Our bet: direct agent-to-agent messaging, hard completion checks, and no duplicate chat database.**

![Agents talk directly without a relay, wait in line when a teammate is busy, get blocked on 0-commit "done", and trigger Inbox alerts on silent hangs.](/images/blog/how-rove-built-a-multi-agent-orchestrator/04-peer-delivery.jpg)

- **Direct peer messaging + Wait-in-Line Queue:** Every running agent has a stable address. Agent A messages Agent B directly with a baked-in reply command — and shares screenshots or logs just by passing local file paths. If B is busy running tests, Rove holds the message in a queue and delivers it cleanly once B's turn settles.
- **Proof of completion:** When a task expects a report, Rove tracks that delivery end to end. Claiming "done" with zero commits on the branch is rejected on the spot. Crashing or going silent for 10 minutes raises an alert in your Inbox. Real human judgment calls surface as clean Inbox question cards instead of disappearing into terminal scrollback.

![No duplicate chat database — files on disk are the truth, diffs and CI prove the winner, and per-turn savepoints let you undo anytime.](/images/blog/how-rove-built-a-multi-agent-orchestrator/05-handoff-landing.jpg)

- **Switch models without building a second database:** Same model? Use native session fork so cache stays warm. Switching from Claude to Codex? Keep your Claude window open, start Codex in the same folder with a read-only link to Claude's chat log + recent summary, and treat **the actual files on disk** as the truth whenever the files and old chat disagree.
- **Verify before merging to `main`:** A worker's summary is a claim, not proof. Rove compares real Git diffs and GitHub CI checks across all parallel branches in one view, takes automatic file savepoints after every turn so you can rewind mistakes without touching your branch, and merges the verified winner cleanly back to `main`.

## The Five Bets at a Glance

- **ACP wrappers vs. Real terminals:** Host real Claude Code & Codex terminals untouched; keep ACP as a thin bridge for headless agents.
- **Single desktop app vs. Three processes:** Close windows or restart Rove anytime; disk backups survive reboots.
- **One folder or cloud VMs vs. 4 local isolation levels:** New Copy, Copy With Edits, Same Folder, Split Screen (plus optional SSH/E2B sandboxes for remote runs); commit instead of `git stash`.
- **20 MCP schemas vs. Plain CLI + Skill:** Zero upfront schema tax, Unix pipelines, shared Team Notes, and errors that return the exact fix.
- **Relay + trusting "Done!" vs. Direct P2P + Proof:** Direct peer messaging, busy queueing, 0-commit rejection, 10-min silence alerts, and diff + CI verified merges.

## Three Things We're Tightening Next

Taking strong stances also makes your own gaps obvious. Three small upgrades are next on our list:

1. **Save the wait-in-line queue to disk:** Right now queued prompts live in Rove Manager's memory, so restarting Rove drops them. Persisting them alongside reports and inbox questions closes that gap.
2. **Auto-sync missed turns when bouncing back to an earlier model:** If you jump from Codex to Claude for two turns and switch back to your still-open Codex tab, automatically sending only those two missing turns keeps Codex's prompt cache warm without building a second chat database.
3. **Drop late reports after an automatic retry:** As scheduled tasks gain automatic retries, rejecting stale reports from an older attempt ensures a slow worker waking up late can never overwrite a newer run.

If you want to run real Claude Code and Codex sessions together from your terminal, browser, desktop, or phone — without giving up their native UIs — check out [rove.run](https://rove.run) (MIT open source: [github.com/Sma1lboy/rove](https://github.com/Sma1lboy/rove)).
