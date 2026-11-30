import { describe, expect, it } from 'vitest'
import { buildToolHash, buildToolUrl, parseToolLink } from './deeplink'

describe('parseToolLink', () => {
  it('解析桌面直达链接', () => {
    expect(parseToolLink('#/tool/json')).toEqual({ toolId: 'json', mode: 'desktop' })
    expect(parseToolLink('#/tool/json/')).toEqual({ toolId: 'json', mode: 'desktop' })
    expect(parseToolLink('#tool/json')).toEqual({ toolId: 'json', mode: 'desktop' })
  })

  it('mode=app 进入纯工具模式', () => {
    expect(parseToolLink('#/tool/json?mode=app')).toEqual({ toolId: 'json', mode: 'app' })
    expect(parseToolLink('#/tool/hash?foo=1&mode=app')).toEqual({ toolId: 'hash', mode: 'app' })
  })

  it('未知 mode 回退为桌面模式', () => {
    expect(parseToolLink('#/tool/json?mode=other')).toEqual({ toolId: 'json', mode: 'desktop' })
    expect(parseToolLink('#/tool/json?mode=')).toEqual({ toolId: 'json', mode: 'desktop' })
    expect(parseToolLink('#/tool/json?mode=APP')).toEqual({ toolId: 'json', mode: 'desktop' })
  })

  it('支持自定义工具 id 与 URL 编码', () => {
    expect(parseToolLink('#/tool/custom-abc_123?mode=app')).toEqual({ toolId: 'custom-abc_123', mode: 'app' })
    expect(parseToolLink('#/tool/custom-a%2Db')).toEqual({ toolId: 'custom-a-b', mode: 'desktop' })
  })

  it('非工具路由或非法 id 返回 null', () => {
    for (const h of ['', '#', '#/', '#/tool', '#/tool/', '#/other/json', '#/tool/json/extra', '#/tool/%E0%A4%A', '#/tool/..%2Fx', '#/tool/a b', '#/tool/ ', '#/tool/<script>']) {
      expect(parseToolLink(h), h).toBeNull()
    }
    expect(parseToolLink('#/tool/' + 'a'.repeat(101))).toBeNull()
  })
})

describe('buildToolHash / buildToolUrl', () => {
  it('生成 hash 与解析互逆', () => {
    for (const mode of ['desktop', 'app'] as const) {
      expect(parseToolLink(buildToolHash('custom-x1', mode))).toEqual({ toolId: 'custom-x1', mode })
    }
    expect(buildToolHash('json')).toBe('#/tool/json')
    expect(buildToolHash('json', 'app')).toBe('#/tool/json?mode=app')
  })

  it('链接基于当前 origin + pathname，兼容 GitHub Pages 的 base 路径', () => {
    expect(buildToolUrl('json', 'app', { origin: 'https://u.github.io', pathname: '/devtools/' })).toBe('https://u.github.io/devtools/#/tool/json?mode=app')
    expect(buildToolUrl('json', 'desktop', { origin: 'http://127.0.0.1:5173', pathname: '/' })).toBe('http://127.0.0.1:5173/#/tool/json')
  })
})
