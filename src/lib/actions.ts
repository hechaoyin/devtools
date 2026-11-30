import { useAppsStore, APP_MANAGER_ID, SETTINGS_ID } from '@/stores/apps'
import { useGroupsStore } from '@/stores/groups'
import { useDesktopStore } from '@/stores/desktop'
import { useWindowsStore } from '@/stores/windows'
import { useUiStore, type MenuItem } from '@/stores/ui'
import { buildToolUrl } from '@/lib/deeplink'
import { copyText } from '@/lib/clipboard'

export function useActions() {
  const apps = useAppsStore()
  const windows = useWindowsStore()
  const ui = useUiStore()
  const groups = useGroupsStore()
  const desktop = useDesktopStore()

  function launch(appId: string) {
    const app = apps.resolve(appId)
    if (!app) return
    ui.closeLaunchpad()
    windows.open(app)
  }

  function openManager(tab?: Parameters<typeof ui.requestManager>[0], action?: Parameters<typeof ui.requestManager>[1]) {
    ui.requestManager(tab, action)
    launch(APP_MANAGER_ID)
  }

  const openSettings = () => launch(SETTINGS_ID)

  /** 纯工具模式只对内置与自定义工具开放，系统应用（应用管理器、设置）不支持 */
  const supportsToolMode = (appId: string) => {
    const app = apps.resolve(appId)
    return !!app && app.kind !== 'system'
  }

  function openToolMode(appId: string) {
    if (!supportsToolMode(appId)) return
    const win = window.open(buildToolUrl(appId, 'app'), '_blank', 'noopener')
    if (!win) ui.showToast('浏览器拦截了新标签页，请允许弹出窗口后重试')
  }

  async function copyToolModeLink(appId: string) {
    if (!supportsToolMode(appId)) return
    const ok = await copyText(buildToolUrl(appId, 'app'))
    ui.showToast(ok ? '已复制纯工具模式链接' : '复制失败，请检查浏览器的剪贴板权限')
  }

  function toolModeItems(appId: string): MenuItem[] {
    if (!supportsToolMode(appId)) return []
    return [
      { label: '以纯工具模式打开', action: () => openToolMode(appId) },
      { label: '复制纯工具模式链接', action: () => copyToolModeLink(appId) },
    ]
  }

  function windowContextMenu(appId: string): MenuItem[] {
    const win = windows.get(appId)
    const tool = toolModeItems(appId)
    return [
      { label: '最小化', action: () => windows.minimize(appId) },
      { label: win?.maximized ? '还原' : '最大化', action: () => windows.toggleMaximize(appId) },
      { label: '关闭', action: () => windows.close(appId) },
      ...(tool.length ? [{ separator: true } as MenuItem, ...tool] : []),
    ]
  }

  function appContextMenu(appId: string): MenuItem[] {
    const app = apps.resolve(appId)
    if (!app) return []
    const open = windows.isOpen(appId)
    const isSystem = app.kind === 'system'
    const items: MenuItem[] = [
      { label: open ? '显示窗口' : '打开', action: () => launch(appId) },
    ]
    if (open) {
      items.push({ label: '退出', action: () => windows.close(appId) })
    }
    if (!isSystem) {
      items.push({ separator: true })
      items.push({
        label: apps.isPinned(appId) ? '从 Dock 中移除' : '保留在 Dock 中',
        action: () => apps.togglePin(appId),
      })
      items.push({
        label: desktop.has(appId) ? '从桌面移除' : '添加到桌面',
        action: () => desktop.toggle(appId),
      })
      items.push({
        label: '在应用管理器中显示',
        action: () => openManager('installed'),
      })
      items.push({ separator: true }, ...toolModeItems(appId))
    }
    return items
  }

  function deleteGroup(groupId: string) {
    const g = groups.get(groupId)
    if (!g) return
    const run = () => groups.remove(groupId)
    if (!g.appIds.length) return run()
    ui.askConfirm({
      title: `删除组「${g.name}」？`,
      message: `组内的 ${g.appIds.length} 个应用不会被卸载，仍可在 Launchpad 与 Dock 中使用。`,
      confirmLabel: '删除',
      danger: true,
      onConfirm: run,
    })
  }

  function groupContextMenu(groupId: string): MenuItem[] {
    return [
      { label: '添加应用…', action: () => groups.openPopover(groupId, 'picker') },
      { label: '重命名', action: () => groups.startRename(groupId) },
      { separator: true },
      { label: '删除组…', action: () => deleteGroup(groupId) },
    ]
  }

  function groupAppContextMenu(groupId: string, appId: string): MenuItem[] {
    return [
      {
        label: '打开',
        action: () => {
          groups.closePopover()
          launch(appId)
        },
      },
      { separator: true },
      { label: '从组中移除', action: () => groups.removeApp(groupId, appId) },
      { separator: true },
      ...toolModeItems(appId),
    ]
  }

  function desktopItemContextMenu(appId: string): MenuItem[] {
    return [
      { label: '打开', action: () => launch(appId) },
      { separator: true },
      { label: '从桌面移除', action: () => desktop.remove(appId) },
      { label: apps.isPinned(appId) ? '从 Dock 中移除' : '保留在 Dock 中', action: () => apps.togglePin(appId) },
      { label: '在应用管理器中显示', action: () => openManager('installed') },
      { separator: true },
      ...toolModeItems(appId),
    ]
  }

  return { launch, openToolMode, copyToolModeLink, toolModeItems, windowContextMenu, desktopItemContextMenu, openManager, openSettings, appContextMenu, deleteGroup, groupContextMenu, groupAppContextMenu }
}
