---
name: worklog
description: Summarize what I did on GitHub over a date range — PRs authored and merged, reviews given, issues opened or closed, commits — formatted for standup, timesheet, or performance review. Use when the user asks "what did I do last week/this month", or wants a worklog, timesheet, or review summary.
argument-hint: "[range: last week | this month | 2026-11-01..2026-11-30] [timesheet|standup|review] [org:x | repo:o/r]"
---

# Worklog

Summarize the user's GitHub activity using the `github` MCP server from this plugin. This is **read-only**.

Arguments: `$ARGUMENTS`

## 1. Parse the arguments
- **Range**: accept phrases like "today", "yesterday", "last week", "this week", "last 14 days", "this month", "last month", "since monday", or explicit `YYYY-MM-DD..YYYY-MM-DD`. Convert them to an absolute `START..END` using the user's local date. **Default: the last 7 days.** Always show the resolved dates in the output heading.
- **Format**: `standup` (short bullets), `timesheet` (grouped by day with rough effort), or `review` (impact-focused, grouped by theme). **Default: `standup`** for ranges of 2 days or less, otherwise `review`.
- **Scope**: an `org:` or `repo:` qualifier, if present, is appended to every query.

## 2. Discover and identify
Tool names vary by server version, so pick the closest match. Call the "get me" tool for the user's login.

## 3. Gather (run in parallel and de-duplicate by URL)
| Activity | Search |
|---|---|
| PRs merged | `is:pr author:@me merged:START..END` |
| PRs opened (not merged yet) | `is:pr author:@me created:START..END -is:merged` |
| Reviews given | `is:pr reviewed-by:@me -author:@me updated:START..END` |
| Issues opened | `is:issue author:@me created:START..END` |
| Issues closed that were assigned to me | `is:issue assignee:@me closed:START..END` |
| Commits | a commit-search tool if there is one (`author:<login> author-date:START..END`). Otherwise list commits by `author=<login>` on the repos found above. |

Page through results until the range is covered, up to 100 items per category. If you hit the cap, say so.

## 4. Summarize
- Group by **repository**, then by **theme** (feature, fix, refactor, docs, review, ops). Infer the theme from titles and labels.
- Each item gets one line with a markdown link and a few words about its *outcome*, not just the title, when that is clear from the title or body.
- Totals line at the top: `N PRs merged · N opened · N reviews · N issues closed · N commits across R repos`.

### Formats
- **standup**: at most 8 bullets, past tense, most important first.
- **timesheet**: one section per day (`Mon 2026-12-01`) listing what was touched that day, using merged, created, or commit timestamps. Do not invent hours. Only add `~` effort hints if the user asks for them.
- **review**: a "Highlights" paragraph (2–3 sentences on impact), then themed sections, then "Helping others" (reviews given, with counts per repo).

## Rules
- Only report activity you found. Never pad the list.
- Commits that belong to a listed PR are counted, not listed separately.
- If a call fails, continue and add `⚠️ Could not check: <what> (<reason>)` at the end. On 401 or 403, point the user to the token setup in the plugin README.
- End with: `Want this in a different format (standup / timesheet / review)?`
