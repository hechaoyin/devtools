// @vitest-environment jsdom
import { createApp, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import App from '@/App.vue'
import { useAppsStore } from '@/stores/apps'
import { useWindowsStore } from '@/stores/windows'
import { STORAGE_KEYS } from '@/lib/storage'

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
  }
}

let unmount: (() => void) | null = null
async function mountAt(hash: string) {
  history.replaceState(null, '', '/' + hash)
  const pinia = createPinia()
  setActivePinia(pinia)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(App)
  app.use(pinia)
  app.mount(host)
  unmount = () => {
    app.unmount()
    host.remove()
  }
  await flush()
  return pinia
}

const $ = (sel: string) => document.querySelector(sel) as HTMLElement | null

const SAVED = {
  [STORAGE_KEYS.windows]: JSON.stringify({ windows: [{ appId: 'xml', x: 50, y: 60, w: 600, h: 400, z: 3, minimized: false, maximized: false }], zCounter: 3, openCount: 1 }),
  [STORAGE_KEYS.groups]: JSON.stringify({ groups: [{ id: 'g1', name: '组', appIds: ['json'], x: 30, y: 60 }] }),
  [STORAGE_KEYS.desktop]: JSON.stringify({ items: [{ appId: 'hash', x: 200, y: 60 }] }),
}

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
})
afterEach(() => {
  unmount?.()
  unmount = null
  history.replaceState(null, '', '/')
})

describe('纯工具模式 #/tool/<id>?mode=app', () => {
  it('只显示该工具，不渲染桌面外壳，且不改写已保存的桌面/窗口数据', async () => {
    for (const [k, v] of Object.entries(SAVED)) localStorage.setItem(k, v)
    await mountAt('#/tool/hash?mode=app')
    expect($('[data-testid=tool-mode]')?.dataset.tool).toBe('hash')
    expect($('[data-testid=tool-mode-name]')?.textContent).toBe('哈希计算')
    for (const sel of ['[data-testid=dock]', '.menubar', '[data-testid=desktop]', '[data-testid=desktop-groups]', '[data-testid=desktop-apps]']) {
      expect($(sel), sel).toBeNull()
    }
    await new Promise((r) => setTimeout(r, 700))
    for (const [k, v] of Object.entries(SAVED)) expect(localStorage.getItem(k), k).toBe(v)
  })

  it('返回桌面：恢复桌面外壳并清掉 hash，已保存窗口保持不变', async () => {
    localStorage.setItem(STORAGE_KEYS.windows, SAVED[STORAGE_KEYS.windows])
    await mountAt('#/tool/hash?mode=app')
    $('[data-testid=tool-mode-back]')!.click()
    await flush()
    expect($('[data-testid=tool-mode]')).toBeNull()
    expect($('[data-testid=desktop]')).not.toBeNull()
    expect(location.hash).toBe('')
    expect(useWindowsStore().isOpen('xml')).toBe(true)
    expect(useWindowsStore().isOpen('hash')).toBe(false)
  })

  it('未安装的内置工具：提示并可「安装并打开」', async () => {
    localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify({ order: ['json'], pinned: ['json'], customTools: [] }))
    const pinia = await mountAt('#/tool/xml?mode=app')
    expect($('[data-testid=tool-mode]')).toBeNull()
    expect($('[data-testid=notice-title]')?.textContent).toContain('尚未安装')
    expect($('[data-testid=notice-back]')).not.toBeNull()
    $('[data-testid=notice-install]')!.click()
    await flush()
    expect(useAppsStore(pinia).isInstalled('xml')).toBe(true)
    expect($('[data-testid=tool-mode]')?.dataset.tool).toBe('xml')
    expect($('[data-testid=tool-notice]')).toBeNull()
  })

  it('不存在的工具：提示并只提供返回桌面', async () => {
    await mountAt('#/tool/not-exist?mode=app')
    expect($('[data-testid=notice-title]')?.textContent).toContain('没有找到')
    expect($('[data-testid=notice-desc]')?.textContent).toContain('not-exist')
    expect($('[data-testid=notice-install]')).toBeNull()
    $('[data-testid=notice-back]')!.click()
    await flush()
    expect($('[data-testid=desktop]')).not.toBeNull()
    expect($('[data-testid=tool-notice]')).toBeNull()
  })
})

describe('桌面直达链接 #/tool/<id>', () => {
  it('进入桌面并打开该工具置顶，不关闭其他已保存窗口，并清掉 hash', async () => {
    localStorage.setItem(STORAGE_KEYS.windows, SAVED[STORAGE_KEYS.windows])
    const pinia = await mountAt('#/tool/hash')
    const windows = useWindowsStore(pinia)
    expect($('[data-testid=desktop]')).not.toBeNull()
    expect(windows.isOpen('hash')).toBe(true)
    expect(windows.isOpen('xml')).toBe(true)
    expect(windows.focusedId).toBe('hash')
    expect(location.hash).toBe('')
  })

  it('工具不存在时在桌面上弹出提示', async () => {
    await mountAt('#/tool/nope')
    expect($('[data-testid=desktop]')).not.toBeNull()
    expect($('[data-testid=tool-notice]')).not.toBeNull()
    expect($('[data-testid=notice-install]')).toBeNull()
  })

  it('内置未安装：提示后安装并在桌面打开', async () => {
    localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify({ order: ['json'], pinned: ['json'], customTools: [] }))
    const pinia = await mountAt('#/tool/xml')
    $('[data-testid=notice-install]')!.click()
    await flush()
    expect(useAppsStore(pinia).isInstalled('xml')).toBe(true)
    expect(useWindowsStore(pinia).isOpen('xml')).toBe(true)
    expect($('[data-testid=tool-notice]')).toBeNull()
  })
})

describe('纯工具模式顶部细栏', () => {
  const bar = () => $('[data-testid=tool-mode-bar]')!
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  it('自动淡出后，鼠标移到顶部边缘区域会再次弹出', async () => {
    await mountAt('#/tool/hash?mode=app')
    expect(bar().classList.contains('visible')).toBe(true)
    await wait(2800)
    expect(bar().classList.contains('visible')).toBe(false)
    $('[data-testid=tool-mode-edge]')!.dispatchEvent(new MouseEvent('mouseenter'))
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(true)
  })

  it('点击小横线弹出细栏', async () => {
    await mountAt('#/tool/hash?mode=app')
    await wait(2800)
    expect(bar().classList.contains('visible')).toBe(false)
    $('[data-testid=tool-mode-handle]')!.click()
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(true)
  })

  it('关闭按钮收起细栏，之后悬停不再弹出，点击小横线或按 Esc 恢复', async () => {
    await mountAt('#/tool/hash?mode=app')
    $('[data-testid=tool-mode-close]')!.click()
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(false)
    $('[data-testid=tool-mode-edge]')!.dispatchEvent(new MouseEvent('mouseenter'))
    window.dispatchEvent(new MouseEvent('mousemove', { clientY: 2 }))
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(false)
    $('[data-testid=tool-mode-handle]')!.click()
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(true)
    $('[data-testid=tool-mode-close]')!.click()
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(bar().classList.contains('visible')).toBe(true)
  })

  it('关闭细栏不影响返回桌面等其他行为', async () => {
    await mountAt('#/tool/hash?mode=app')
    $('[data-testid=tool-mode-close]')!.click()
    await nextTick()
    expect($('[data-testid=tool-mode]')).not.toBeNull()
  })
})
