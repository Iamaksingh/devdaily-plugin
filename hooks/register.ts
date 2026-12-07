import type { Register } from 'claude-code'

// Tools served by this plugin's own GitHub server. Other GitHub servers you
// configure yourself are not touched.
const OUR_GITHUB_TOOL = /^mcp__plugin_devdaily_github__(.+)$/

// Allowlist: only tools that read. Anything else (create_*, merge_*, add_*,
// update_*, ...) changes GitHub state and is refused.
const READ_ONLY = /^(get|list|search)_|_read$/

export const register: Register = on => {
  on('tool.call', ($, e, next) => {
    const name = OUR_GITHUB_TOOL.exec(e.tool)?.[1]
    if (name === undefined || READ_ONLY.test(name)) return next(e)
    return {
      deny: `${$.plugin.name} is read-only: "${name}" would change GitHub, so it was blocked.`,
    }
  }).catch(($, e, next) => {
    if (next.called) return next(e)
    // Fail closed for our GitHub tools, fail open for everything else.
    return OUR_GITHUB_TOOL.test(e.tool)
      ? { deny: `${$.plugin.name}: its read-only guard failed, so the GitHub call was blocked.` }
      : next(e)
  })
}
