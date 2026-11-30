// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDesktopStore } from './desktop'
import { useGroupsStore } from './groups'
import { useAppsStore } from './apps'
import { STORAGE_KEYS } from '@/lib/storage'
import { ARRANGE_MARGIN, DOCK_RESERVED, GROUP_H, GROUP_W, MENU_BAR_HEIGHT } from '@/lib/layout'

const VP = { w: 1280, h: 800 }
const tick = () => new Promise((r) => setTimeout(r, 20))

function fresh() {
  setActivePinia(createPinia())
  const groups = useGroupsStore()
  groups.setViewport(VP)
  return { desktop: useDesktopStore(), groups, apps: useAppsStore() }
}

beforeEach(() => localStorage.clear())

describe('桌面应用', () => {
  it('添加已安装应用，重复添加或未安装应用被拒绝', () => {
    const { desktop } = fresh()
    expect(desktop.add('json')).toBe(true)
    expect(desktop.add('json')).toBe(false)
    expect(desktop.add('not-exist')).toBe(false)
    expect(desktop.items.map((i) => i.appId)).toEqual(['json'])
  })

  it('默认放到空位，彼此及与应用组不重叠', () => {
    const { desktop, groups } = fresh()
    const gid = groups.create()
    desktop.add('json')
    desktop.add('xml')
    const g = groups.get(gid)!
    const [a, b] = desktop.items
    for (const [p, q] of [[g, a], [g, b], [a, b]]) {
      expect(Math.abs(p.x - q.x) >= GROUP_W * 0.6 || Math.abs(p.y - q.y) >= GROUP_H * 0.6).toBe(true)
    }
  })

  it('新建应用组时避开桌面应用图标', () => {
    const { desktop, groups } = fresh()
    desktop.add('json')
    const gid = groups.create()
    const g = groups.get(gid)!
    const a = desktop.items[0]
    expect(Math.abs(g.x - a.x) >= GROUP_W * 0.6 || Math.abs(g.y - a.y) >= GROUP_H * 0.6).toBe(true)
  })

  it('指定落点时以该点为中心并约束在可视区域内', () => {
    const { desktop } = fresh()
    desktop.add('json', { x: 5000, y: 5000 })
    expect(desktop.items[0].x).toBe(VP.w - GROUP_W)
    expect(desktop.items[0].y).toBe(VP.h - DOCK_RESERVED - GROUP_H)
    desktop.moveTo('json', -100, -100)
    expect(desktop.items[0]).toMatchObject({ x: 0, y: MENU_BAR_HEIGHT + 4 })
  })

  it('toggle 与 remove', () => {
    const { desktop } = fresh()
    desktop.toggle('hash')
    expect(desktop.has('hash')).toBe(true)
    desktop.toggle('hash')
    expect(desktop.has('hash')).toBe(false)
  })

  it('卸载应用后桌面图标一并移除', async () => {
    const { desktop, apps } = fresh()
    desktop.add('json')
    desktop.add('xml')
    apps.uninstall('xml')
    await tick()
    expect(desktop.items.map((i) => i.appId)).toEqual(['json'])
  })

  it('持久化到 localStorage 并在刷新后恢复', async () => {
    const { desktop } = fresh()
    desktop.add('json', { x: 300, y: 300 })
    await tick()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.desktop)!).items).toHaveLength(1)
    const again = fresh().desktop
    expect(again.items).toEqual(desktop.items)
  })

  it('读取脏数据时丢弃非法与重复项', () => {
    localStorage.setItem(
      STORAGE_KEYS.desktop,
      JSON.stringify({ items: [{ appId: 'json', x: 1, y: 40 }, { appId: 'json', x: 9, y: 9 }, { appId: 5 }, null, { appId: 'xml', x: 'a', y: 1 }] }),
    )
    const { desktop } = fresh()
    expect(desktop.items).toEqual([{ appId: 'json', x: 1, y: 40 }])
  })
})

describe('整理图标', () => {
  it('把应用组与桌面应用统一整理成网格，保持视觉顺序', async () => {
    const { desktop, groups } = fresh()
    const g = groups.create({ name: '组', at: { x: 700, y: 500 } })
    desktop.add('json', { x: 300, y: 100 })
    desktop.add('xml', { x: 100, y: 100 })
    desktop.arrange('row')
    const first = desktop.items.find((i) => i.appId === 'xml')!
    const second = desktop.items.find((i) => i.appId === 'json')!
    const grp = groups.get(g)!
    expect(first).toMatchObject({ x: ARRANGE_MARGIN, y: MENU_BAR_HEIGHT + ARRANGE_MARGIN })
    expect(second.y).toBe(first.y)
    expect(second.x).toBeGreaterThan(first.x)
    expect(grp.y).toBe(first.y)
    expect(grp.x).toBeGreaterThan(second.x)
    desktop.arrange('column')
    expect(desktop.items.find((i) => i.appId === 'xml')).toMatchObject({ x: ARRANGE_MARGIN, y: MENU_BAR_HEIGHT + ARRANGE_MARGIN })
    expect(groups.get(g)!.x).toBe(ARRANGE_MARGIN)
    await tick()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.desktop)!).items[0].x).toBe(desktop.items[0].x)
  })
})
