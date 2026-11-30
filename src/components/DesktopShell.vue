<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import MenuBar from './MenuBar.vue'
import Dock from './Dock.vue'
import Launchpad from './Launchpad.vue'
import DesktopGroups from './DesktopGroups.vue'
import DesktopApps from './DesktopApps.vue'
import DesktopAppPicker from './DesktopAppPicker.vue'
import GroupPopover from './GroupPopover.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import WindowManager from './WindowManager.vue'
import ContextMenu from './ContextMenu.vue'
import AboutDialog from './AboutDialog.vue'
import ToastHost from './ToastHost.vue'
import ToolNotice from './ToolNotice.vue'
import { useSettingsStore } from '@/stores/settings'
import { useUiStore } from '@/stores/ui'
import { useGroupsStore } from '@/stores/groups'
import { useDesktopStore } from '@/stores/desktop'
import { useAppsStore } from '@/stores/apps'
import { useRouteStore } from '@/stores/route'
import { useActions } from '@/lib/actions'

const settings = useSettingsStore()
const ui = useUiStore()
const groups = useGroupsStore()
const desktop = useDesktopStore()
const apps = useAppsStore()
const route = useRouteStore()
const { openManager, openSettings, launch } = useActions()

/** 普通直达链接 #/tool/<id>：进入桌面并把该工具打开置顶，已保存的其他窗口保持不动；无法打开时给出提示 */
const notice = ref<string | null>(null)
function handleLink() {
  const link = route.link
  if (!link || link.mode !== 'desktop') return
  if (apps.resolveInstalled(link.toolId)) {
    launch(link.toolId)
    route.clear()
  } else {
    notice.value = link.toolId
    route.clear()
  }
}
onMounted(handleLink)
watch(() => route.link, handleLink)

function installAndOpen() {
  const id = notice.value
  notice.value = null
  if (id) launch(id)
}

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
    <ToolNotice v-if="notice" :id="notice" variant="dialog" @installed="installAndOpen" @back="notice = null" />
    <ToastHost />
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
