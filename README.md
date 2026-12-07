# devdaily

**Your GitHub morning brief and worklog, inside Claude Code.**

devdaily is a [Claude Code](https://claude.com/claude-code) plugin that connects to the official [GitHub MCP server](https://github.com/github/github-mcp-server) and gives you two commands for everyday work:

| Command | What it does |
|---|---|
| `/devdaily:standup` | Morning brief: PRs waiting for your review, new feedback and CI failures on your PRs, issues assigned to you, and a standup note ready to paste. |
| `/devdaily:worklog` | A summary of what you did over any date range, formatted for a standup, a timesheet, or a performance review. |

Both commands are **read-only**. devdaily never comments, merges, or changes anything on GitHub. See [Security model](#security-model).

---

## Contents
- [Requirements](#requirements)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Security model](#security-model)
- [Customization](#customization)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Roadmap](#roadmap)

---

## Requirements

- **Claude Code** 2.1.275 or later (CLI, desktop app, or IDE extension).
- A **GitHub account** and a **fine-grained personal access token** (setup below).
- Network access to `api.githubcopilot.com`, which hosts the GitHub MCP server. You don't need Docker unless you choose the [local server option](#use-a-local-docker-server-instead-of-the-remote-one).

## Installation

### From GitHub (recommended)

At the prompt of a Claude Code terminal session:

```
/plugin install devdaily --marketplace Iamaksingh/devdaily-plugin
```

Answer `y` to add the marketplace, then press Enter to install at user scope.

Or from a shell:

```bash
claude plugin install devdaily --marketplace Iamaksingh/devdaily-plugin
```

In the **desktop app**, click **+** next to the prompt box, choose **Plugins**, then **Add marketplace**, enter `Iamaksingh/devdaily-plugin`, and then choose **Add plugin**.

> If this repository is private, you can install only if you have read access to it and your machine already has a git credential for github.com (an SSH key, or `gh auth login` followed by `gh auth setup-git`).

### From a local clone (for development)

```bash
git clone https://github.com/Iamaksingh/devdaily-plugin.git
claude --plugin-dir ./devdaily-plugin
```

## Configuration

devdaily reads your GitHub token from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable.

### 1. Create a fine-grained token

GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.

| Setting | Value |
|---|---|
| Resource owner | Your user account, or the organization whose repos you want covered |
| Repository access | All repositories, or the ones you work in |
| Permissions: **Contents** | Read-only |
| Permissions: **Issues** | Read-only |
| Permissions: **Pull requests** | Read-only |
| Permissions: **Actions** | Read-only |
| Permissions: **Commit statuses** | Read-only |
| Permissions: **Metadata** | Read-only (required) |

If your organization enforces SAML SSO, authorize the token for that organization after you create it.

### 2. Set the environment variable

**Windows (PowerShell)**
```powershell
setx GITHUB_PERSONAL_ACCESS_TOKEN "github_pat_xxxxxxxx"
```
Open a new terminal afterwards so the variable is picked up.

**macOS / Linux**
```bash
echo 'export GITHUB_PERSONAL_ACCESS_TOKEN="github_pat_xxxxxxxx"' >> ~/.zshrc   # or ~/.bashrc
source ~/.zshrc
```

> ⚠️ Never commit your token. devdaily never stores it. `.mcp.json` refers to it only as `${GITHUB_PERSONAL_ACCESS_TOKEN}`.

### 3. Check the connection

Start Claude Code and run `/mcp`. The server `plugin:devdaily:github` should show as **connected**.

## Usage

### `/devdaily:standup [scope]`

```
/devdaily:standup
/devdaily:standup org:my-company
/devdaily:standup repo:my-company/api
```

| Argument | Meaning | Default |
|---|---|---|
| `scope` | Any GitHub search qualifier (`org:`, `repo:`, `user:`) that limits every query | All of GitHub |

The brief covers activity since the start of your last working day. On Monday, that means since Friday morning.

**Example output**

```markdown
## ☀️ Standup brief — Monday, 7 Dec 2026

### 🔥 Top 3 for today
1. Fix failing `lint` check on api#412. It is blocking merge.
2. Review web#98 from @sam. Waiting 3 days.
3. Triage newly assigned api#430 (prod error on checkout).

### 👀 Waiting for my review (2)
- [web#98 Add dark mode toggle](https://github.com/...) — by @sam, waiting 3d
- [api#415 Bump express to 5.1](https://github.com/...) — by @dependabot, waiting 1d

### 📬 My PRs (2)
- [api#412 Cache user sessions](https://github.com/...) — ❌ CI failing (lint) · 💬 2 new comments from @lee
- [api#409 Retry webhook delivery](https://github.com/...) — ✅ approved

### 📋 Assigned issues (1)
- [api#430 500 on checkout](https://github.com/...) — 🆕 new since Friday

### 📝 Standup note (copy-paste)
**Yesterday:** Opened api#412 (session caching); reviewed web#95.
**Today:** Fix lint on api#412, review web#98, look into api#430. *(draft)*
**Blockers:** None
```

### `/devdaily:worklog [range] [format] [scope]`

```
/devdaily:worklog
/devdaily:worklog yesterday standup
/devdaily:worklog last week
/devdaily:worklog this month review org:my-company
/devdaily:worklog 2026-11-01..2026-11-30 timesheet
```

| Argument | Accepted values | Default |
|---|---|---|
| `range` | `today`, `yesterday`, `this week`, `last week`, `last N days`, `this month`, `last month`, `since monday`, `YYYY-MM-DD..YYYY-MM-DD` | Last 7 days |
| `format` | `standup` (short bullets) · `timesheet` (grouped by day) · `review` (impact summary grouped by theme) | `standup` for ranges of 2 days or less, `review` for longer ranges |
| `scope` | `org:…`, `repo:…` | All of GitHub |

The worklog counts:
- PRs merged and PRs opened
- reviews you gave on other people's PRs
- issues you opened, and issues assigned to you that were closed
- commits (commits that belong to a listed PR are counted but not listed separately)

## How it works

devdaily is built on the [Model Context Protocol (MCP)](https://modelcontextprotocol.io):

```
┌──────────────────────── Claude Code (Host) ────────────────────────┐
│                                                                    │
│  /devdaily:standup ─┐                                              │
│  /devdaily:worklog ─┴─► Claude ──► tool call ──► hooks/register.ts │
│      (skills = instructions)                     (read-only gate)  │
│                                                          │         │
│                                               MCP Client │         │
└──────────────────────────────────────────────────────────┼─────────┘
                                                           │ JSON-RPC 2.0 over HTTPS
                                                           │ Authorization: Bearer <PAT>
                                                           ▼
                                  GitHub MCP Server (api.githubcopilot.com/mcp)
                                  toolsets: context, repos, issues, pull_requests, actions
```

| MCP concept | How devdaily uses it |
|---|---|
| **Host / Client / Server** | Claude Code is the host. It opens one MCP client for each server in [`.mcp.json`](.mcp.json). GitHub runs the server. |
| **JSON-RPC** | The client and server exchange JSON-RPC 2.0 messages: `initialize`, `tools/list`, `tools/call`. |
| **Tool discovery** | On connect, the client calls `tools/list`. The skills tell Claude to choose tools by role (for example "search pull requests"), not by exact name, because tool names change between server versions. |
| **Tools** | Read tools such as `get_me` and the search and list tools for PRs and issues, CI checks, and commits. |
| **Prompts / skills** | [`skills/standup`](skills/standup/SKILL.md) and [`skills/worklog`](skills/worklog/SKILL.md) say which queries to run and how to format the result. |
| **Authentication** | A PAT is sent in the `Authorization: Bearer` header and filled in from your environment at connect time. |
| **Permissions** | A token with read-only permissions, plus the server's read-only mode, plus a `tool.call` hook. See below. |
| **Error handling** | When one call fails, the skills keep going and list what couldn't be checked. A `401` or `403` stops the run and points you to token setup. |

The searches behind each section:

| Section | GitHub search |
|---|---|
| Waiting for my review | `is:pr is:open user-review-requested:@me -is:draft -author:app/dependabot -author:app/renovate`, oldest first, ⏰ if over 2 days old. Team requests are shown as a count. |
| My open PRs | `is:pr is:open author:@me archived:false` |
| Assigned issues | `is:issue is:open assignee:@me archived:false` |
| PRs merged (worklog) | `is:pr author:@me merged:START..END` |
| Reviews given (worklog) | `is:pr reviewed-by:@me -author:@me updated:START..END` |

## Security model

devdaily blocks writes in three places:

1. **Token.** The fine-grained token grants only read permissions, so GitHub itself refuses writes.
2. **Server.** The `X-MCP-Readonly: true` header asks the GitHub MCP server to expose only read tools. `X-MCP-Toolsets` limits which tool groups load at all.
3. **Client.** [`hooks/register.ts`](hooks/register.ts) checks every tool call. A call to devdaily's GitHub server goes through only if the tool name starts with `get_`, `list_` or `search_`, or ends in `_read`. Everything else is refused. If the guard itself errors, it **fails closed** for GitHub calls and leaves other tools alone.

GitHub MCP servers that you configure outside this plugin are **not** affected by the guard.

What leaves your machine: GitHub API requests go to `api.githubcopilot.com`. The results come back into your Claude Code session, where your normal Claude Code data policies apply.

## Customization

### Change which tool groups load
Edit `X-MCP-Toolsets` in [`.mcp.json`](.mcp.json). The available toolsets are listed in the [GitHub MCP server docs](https://github.com/github/github-mcp-server#available-toolsets). Loading fewer tools saves context tokens.

### Use a local Docker server instead of the remote one
Replace the `github` entry in `.mcp.json` with:

```json
{
  "mcpServers": {
    "github": {
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "-e", "GITHUB_PERSONAL_ACCESS_TOKEN",
        "-e", "GITHUB_TOOLSETS",
        "-e", "GITHUB_READ_ONLY",
        "ghcr.io/github/github-mcp-server"
      ],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_PERSONAL_ACCESS_TOKEN}",
        "GITHUB_TOOLSETS": "context,repos,issues,pull_requests,actions",
        "GITHUB_READ_ONLY": "1"
      }
    }
  }
}
```

Keep the server key as `github` so the read-only guard still matches.

### Use OAuth instead of a token
Remove the `Authorization` header from `.mcp.json`, then run `/mcp` in Claude Code, select `plugin:devdaily:github`, and choose **Authenticate** to sign in through your browser.

### Change the output
The output layout is plain markdown in [`skills/standup/SKILL.md`](skills/standup/SKILL.md) and [`skills/worklog/SKILL.md`](skills/worklog/SKILL.md). Edit the template sections to change it.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `/mcp` shows `plugin:devdaily:github` as **failed** or **needs auth** | `GITHUB_PERSONAL_ACCESS_TOKEN` is not set in the environment Claude Code started from. Set it, open a new terminal, and restart Claude Code. |
| `401 Unauthorized` | The token has expired or was copied wrong. Create a new one. |
| `403 Forbidden` or `Resource not accessible` | The token is missing a permission or doesn't cover that repo or org, or SSO hasn't been authorized for it. |
| Some org repos are missing from results | Fine-grained tokens cover one resource owner. Create the token with the organization as owner, or narrow the command with `org:`. |
| `⚠️ Could not check: …` at the end of the output | One call failed, often because of a rate limit. Run the command again in a minute. |
| `devdaily is read-only: "<tool>" would change GitHub` | Working as intended. A write was attempted and blocked. |
| Commands don't appear | Run `/plugin` and check that devdaily is installed and enabled. When loading from a folder, use `--plugin-dir`. |

## Project structure

```
devdaily/
├── .claude-plugin/
│   ├── plugin.json          # Plugin manifest
│   └── marketplace.json     # Makes this repo installable with /plugin install
├── .mcp.json                # GitHub MCP server connection
├── hooks/
│   ├── hooks.json           # Registers the hooks module
│   └── register.ts          # Read-only guard on tool calls
└── skills/
    ├── standup/SKILL.md     # /devdaily:standup
    └── worklog/SKILL.md     # /devdaily:worklog
```

## Contributing

1. Fork the repo and clone your fork.
2. Run it locally with `claude --plugin-dir .`.
3. Validate before opening a PR:
   ```bash
   claude plugin validate .
   ```
4. Keep the plugin read-only. Any new command that needs write access should be a separate plugin or sit behind an explicit opt-in.

## Roadmap

- `/devdaily:pr-describe`: write a PR description from the diff and the linked issue.
- `/devdaily:ci-explain`: explain why a workflow run failed.
- Optional Slack or Jira MCP servers, for posting the standup or linking tickets.
