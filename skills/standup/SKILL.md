---
name: standup
description: Morning standup brief from GitHub — PRs waiting for my review, new feedback on my PRs, issues assigned to me, failing CI on my PRs — plus a ready-to-paste standup note. Use when the user asks for their standup, morning brief, or "what needs my attention on GitHub".
argument-hint: "[scope e.g. org:my-org or repo:owner/name]"
---

# Morning standup brief

Build the user's morning GitHub brief using the `github` MCP server from this plugin. Everything here is **read-only**: never create, comment, merge, or change anything.

Optional scope from the user: `$ARGUMENTS` (for example `org:acme` or `repo:acme/api`). If given, append it to every search query below. If empty, search all of GitHub for the user.

## 1. Discover and identify
- Look at the GitHub tools you have. Tool names vary between server versions, so pick the closest match for each step (for example `search_pull_requests` or `search_issues` for search, `pull_request_read` or `get_pull_request_*` for PR details).
- Call the "get me" tool (for example `get_me`) to get the user's login.
- Work out the **lookback window**: since the start of the last working day (on Monday, that means since Friday morning). Use the user's local date.

## 2. Gather (run independent calls in parallel)
| Section | Query or tool |
|---|---|
| Waiting for my review (direct) | `is:pr is:open user-review-requested:@me -is:draft -author:app/dependabot -author:app/renovate archived:false` |
| Waiting for my review (via team) | `is:pr is:open review-requested:@me -is:draft -author:app/dependabot -author:app/renovate archived:false`, minus the direct ones (count only) |
| My open PRs | `is:pr is:open author:@me archived:false` |
| Assigned to me | `is:issue is:open assignee:@me archived:false`, sorted by recently updated |
| What I did yesterday | `author:@me` PRs and issues updated in the window, plus `reviewed-by:@me -author:@me` in the window |

For **each of my open PRs** (at most 10, most recently updated first), get:
- reviews and comments since the window started. Note **changes requested**, **approved**, and new comments, and who left them.
- CI status of the head commit (check runs or combined status). Note **failing** or **pending** checks and the name of the failed check.
- whether it has merge conflicts, if the tool reports that.

Cap every list at 10 items and say how many more there are.

Review requests: list direct requests **oldest first** (by when the review was requested, or by PR creation date if that isn't available), and mark any that have waited more than 2 days with ⏰. Draft PRs and PRs from bots are left out. Include them only if the user asks, for example with "include drafts" or "include bots" in `$ARGUMENTS`.

## 3. Output
Use this exact layout. Every PR or issue is a markdown link: `[repo#123 title](url)`.

```
## ☀️ Standup brief — <weekday, date>

### 🔥 Top 3 for today
1. <the most urgent item and why — failing CI or changes requested on my PR come first, then review requests older than 1 day, then new assigned issues>

### 👀 Waiting for my review (N)
- ⏰ [repo#120 title](url) — by @author, waiting 4d
- [repo#123 title](url) — by @author, waiting 1d
- + M more requested from your teams

### 📬 My PRs (N)
- [repo#45 title](url) — ❌ CI failing (lint) · 💬 2 new comments from @x · ✅ approved

### 📋 Assigned issues (N)
- [repo#67 title](url) — updated 3h ago · 🆕 new since yesterday

### 📝 Standup note (copy-paste)
**Yesterday:** ...
**Today:** ...
**Blockers:** ... (or "None")
```

## Rules
- Write the "Yesterday" part only from activity you actually found. Never make up work.
- "Today" is a suggestion based on the Top 3. Say it is a draft.
- If a tool is missing or a call fails (auth, rate limit, 404), keep going. Add a line at the end: `⚠️ Could not check: <what> (<reason>)`.
- If the very first call fails with 401 or 403, stop and tell the user to check that `GITHUB_PERSONAL_ACCESS_TOKEN` is set and has the right scopes. See the plugin README.
- Leave out empty sections, except show "Waiting for my review (0) 🎉".
