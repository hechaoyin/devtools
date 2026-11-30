export type LinkMode = 'desktop' | 'app'

export interface ToolLink {
  toolId: string
  mode: LinkMode
}

const ID_RE = /^[A-Za-z0-9][\w.-]{0,99}$/

/** 解析 hash 路由：`#/tool/<id>` 进入桌面并打开工具，`#/tool/<id>?mode=app` 进入纯工具模式；其他一律视为普通桌面 */
export function parseToolLink(hash: string): ToolLink | null {
  const raw = hash.replace(/^#/, '')
  const q = raw.indexOf('?')
  const path = q === -1 ? raw : raw.slice(0, q)
  const query = q === -1 ? '' : raw.slice(q + 1)
  const parts = path.split('/').filter(Boolean)
  if (parts.length !== 2 || parts[0] !== 'tool') return null
  let toolId: string
  try {
    toolId = decodeURIComponent(parts[1])
  } catch {
    return null
  }
  if (!ID_RE.test(toolId)) return null
  const mode: LinkMode = new URLSearchParams(query).get('mode') === 'app' ? 'app' : 'desktop'
  return { toolId, mode }
}

export function buildToolHash(toolId: string, mode: LinkMode = 'desktop'): string {
  return `#/tool/${encodeURIComponent(toolId)}${mode === 'app' ? '?mode=app' : ''}`
}

/** 完整链接：使用当前页面的 origin + pathname（含 GitHub Pages 的 base 路径），不依赖服务端路由回退 */
export function buildToolUrl(toolId: string, mode: LinkMode, loc: Pick<Location, 'origin' | 'pathname'> = location): string {
  return `${loc.origin}${loc.pathname}${buildToolHash(toolId, mode)}`
}
