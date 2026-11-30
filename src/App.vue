<script setup lang="ts">
import { watchEffect } from 'vue'
import MenuBar from './components/MenuBar.vue'
import Dock from './components/Dock.vue'
import Launchpad from './components/Launchpad.vue'
import DesktopGroups from './components/DesktopGroups.vue'
import DesktopApps from './components/DesktopApps.vue'
import DesktopAppPicker from './components/DesktopAppPicker.vue'
import GroupPopover from './components/GroupPopover.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import WindowManager from './components/WindowManager.vue'
import ContextMenu from './components/ContextMenu.vue'
import AboutDialog from './components/AboutDialog.vue'
import { useSettingsStore } from './stores/settings'
import { useUiStore } from './stores/ui'
import { useGroupsStore } from './stores/groups'
import { useDesktopStore } from './stores/desktop'
import { useActions } from './lib/actions'

const settings = useSettingsStore()
const ui = useUiStore()
const groups = useGroupsStore()
const desktop = useDesktopStore()
const { openManager, openSettings } = useActions()

watchEffect(() => {
  document.documentElement.dataset.theme = settings.isDark ? 'dark' : 'light'
})

/** 只在点击桌面空白处时接管右键；窗口、Dock、菜单栏等自行处理，窗口内容区保留浏览器原生菜单 */
function desktopMenu(e: MouseEvent) {
  e.preventDefault()
  desktop.selectedId = null
  ui.showContextMenu(e.clientX, e.clientY, [
    { label: '添加应用到桌面…', action: () => (ui.desktopPickerOpen = true) },
    { label: '新建应用组', action: () => groups.createAndRename({ x: e.clientX, y: e.clientY }) },
    { separator: true },
    { label: '整理图标：从左到右', action: () => desktop.arrange('row') },
    { label: '整理图标：从上到下', action: () => desktop.arrange('column') },
    { separator: true },
    { label: '打开 Launchpad', action: ui.openLaunchpad },
    { label: '应用管理器…', action: () => openManager() },
    { separator: true },
    { label: '更换壁纸…', action: openSettings },
    { label: settings.isDark ? '切换到浅色模式' : '切换到深色模式', action: settings.toggleTheme },
  ])
}
</script>

<template>
  <div class="desktop" data-testid="desktop" :style="{ background: settings.wallpaperCss }" @contextmenu.self="desktopMenu">
    <MenuBar />
    <DesktopGroups />
    <DesktopApps />
    <WindowManager />
    <Dock />
    <GroupPopover />
    <Launchpad />
    <ContextMenu />
    <AboutDialog />
    <DesktopAppPicker />
    <ConfirmDialog />
  </div>
</template>

<style scoped>
.desktop {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background-size: cover;
  transition: background 0.4s;
}
</style>
