<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import DesktopShell from './components/DesktopShell.vue'
import ToolMode from './components/ToolMode.vue'
import { useSettingsStore } from './stores/settings'
import { useRouteStore } from './stores/route'

const settings = useSettingsStore()
const route = useRouteStore()

/** 纯工具模式下不挂载桌面外壳，因此不会读取或改写已保存的桌面 / 窗口状态 */
const toolLink = computed(() => (route.link?.mode === 'app' ? route.link : null))

watchEffect(() => {
  document.documentElement.dataset.theme = settings.isDark ? 'dark' : 'light'
})
</script>

<template>
  <ToolMode v-if="toolLink" :link="toolLink" />
  <DesktopShell v-else />
</template>
