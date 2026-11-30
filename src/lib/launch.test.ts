// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAppsStore } from '@/stores/apps'
import { useRouteStore } from '@/stores/route'
import { useWindowsStore } from '@/stores/windows'
import { STORAGE_KEYS } from '@/lib/storage'
import { useLaunch } from './launch'

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
})

describe('resolveInstalled', () => {
  it('未安装的内置工具不可用，系统应用与已安装工具可用', () => {
    localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify({ order: ['json'], pinned: ['json'], customTools: [] }))
    setActivePinia(createPinia())
    const apps = useAppsStore()
    expect(apps.resolveInstalled('json')?.id).toBe('json')
    expect(apps.resolveInstalled('xml')).toBeUndefined()
    expect(apps.resolveInstalled('system.settings')?.id).toBe('system.settings')
    expect(apps.resolveInstalled('nope')).toBeUndefined()
    apps.install('xml')
    expect(apps.resolveInstalled('xml')?.id).toBe('xml')
  })
})

describe('useLaunch', () => {
  it('桌面模式：打开窗口', async () => {
    setActivePinia(createPinia())
    useLaunch()('json')
    expect(useWindowsStore().isOpen('json')).toBe(true)
    await new Promise((r) => setTimeout(r, 600))
  })

  it('纯工具模式：在当前标签页切换工具，不创建窗口、不写桌面数据', async () => {
    history.replaceState(null, '', '/#/tool/json?mode=app')
    setActivePinia(createPinia())
    const route = useRouteStore()
    useLaunch()('xml')
    expect(location.hash).toBe('#/tool/xml?mode=app')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(route.link).toEqual({ toolId: 'xml', mode: 'app' })
    await new Promise((r) => setTimeout(r, 600))
    expect(localStorage.getItem(STORAGE_KEYS.windows)).toBeNull()
  })

  it('目标工具不可用时不做任何事', () => {
    localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify({ order: ['json'], pinned: ['json'], customTools: [] }))
    setActivePinia(createPinia())
    useLaunch()('xml')
    expect(useWindowsStore().isOpen('xml')).toBe(false)
  })
})
