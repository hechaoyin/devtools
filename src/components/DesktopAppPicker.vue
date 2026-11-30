<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { useEventListener } from '@vueuse/core'
import AppIcon from './AppIcon.vue'
import { useAppsStore } from '@/stores/apps'
import { useDesktopStore } from '@/stores/desktop'
import { useUiStore } from '@/stores/ui'

const apps = useAppsStore()
const desktop = useDesktopStore()
const ui = useUiStore()

useEventListener(window, 'keydown', (e) => {
  if (ui.desktopPickerOpen && e.key === 'Escape') ui.desktopPickerOpen = false
})
</script>

<template>
  <Transition name="fade">
    <div v-if="ui.desktopPickerOpen" class="overlay" data-testid="desktop-picker" @mousedown.self="ui.desktopPickerOpen = false" @contextmenu.prevent>
      <div class="dialog glass" role="dialog" aria-label="添加应用到桌面">
        <div class="head">
          <h2>添加应用到桌面</h2>
          <button class="btn btn-primary" data-testid="desktop-picker-done" @click="ui.desktopPickerOpen = false">完成</button>
        </div>
        <div class="list">
          <button
            v-for="a in apps.installedApps"
            :key="a.id"
            class="row"
            :class="{ on: desktop.has(a.id) }"
            :data-testid="`desktop-pick-${a.id}`"
            @click="desktop.toggle(a.id)"
          >
            <AppIcon :icon="a.icon" :color="a.color" :size="30" />
            <span class="name">{{ a.name }}</span>
            <span class="check"><Check v-if="desktop.has(a.id)" :size="14" :stroke-width="3" /></span>
          </button>
          <p v-if="!apps.installedApps.length" class="hint">还没有已安装的工具，请先在应用管理器中安装</p>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 99000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.18);
}
.dialog {
  width: 340px;
  padding: 16px 14px 14px;
  border-radius: 14px;
  background: var(--menu-bg);
  border: 0.5px solid var(--border);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.4);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 10px;
}
h2 {
  margin: 0;
  font-size: 15px;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 360px;
  overflow-y: auto;
}
.row {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 8px;
  border-radius: 8px;
  cursor: default;
  color: var(--text);
}
.row:hover {
  background: var(--control-hover);
}
.name {
  flex: 1;
  font-size: 13px;
}
.check {
  display: flex;
  width: 16px;
  color: var(--accent);
}
.hint {
  margin: 8px 4px;
  font-size: 12px;
  color: var(--text-dim);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
