<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft, X } from 'lucide-vue-next'
import AppIcon from './AppIcon.vue'
import CustomToolView from './CustomToolView.vue'
import ToolNotice from './ToolNotice.vue'
import { useAppsStore } from '@/stores/apps'
import { useRouteStore } from '@/stores/route'
import type { ToolLink } from '@/lib/deeplink'

const props = defineProps<{ link: ToolLink }>()

const apps = useAppsStore()
const route = useRouteStore()

const app = computed(() => apps.resolveInstalled(props.link.toolId))
const content = computed(() => (app.value?.loader ? defineAsyncComponent(app.value.loader) : null))

const HIDE_DELAY = 2600
const EDGE_ZONE = 14
const visible = ref(true)
const hovering = ref(false)
const dismissed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function show() {
  visible.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!hovering.value) visible.value = false
  }, HIDE_DELAY)
}
/** 悬停、键盘聚焦等被动唤出；用户关闭细栏后不再自动弹出 */
function wake() {
  if (!dismissed.value) show()
}
/** 点击小横线、按 Alt / Esc 等主动唤出，同时取消「已关闭」 */
function summon() {
  dismissed.value = false
  show()
}
function dismiss() {
  dismissed.value = true
  hovering.value = false
  clearTimeout(timer)
  visible.value = false
}
function enter() {
  hovering.value = true
  wake()
}
function leave() {
  hovering.value = false
  wake()
}

const baseTitle = document.title
watch(
  app,
  (a) => {
    document.title = a ? `${a.name} · 工具箱` : baseTitle
  },
  { immediate: true },
)

function onMove(e: MouseEvent) {
  if (e.clientY <= EDGE_ZONE) wake()
}
function onKey(e: KeyboardEvent) {
  if (e.altKey || e.key === 'Escape') summon()
}

onMounted(() => {
  wake()
  window.addEventListener('mousemove', onMove, { passive: true, capture: true })
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('mousemove', onMove, { capture: true })
  window.removeEventListener('keydown', onKey)
  document.title = baseTitle
})
</script>

<template>
  <ToolNotice v-if="!app" :id="link.toolId" variant="page" />
  <div v-else class="tool-mode" data-testid="tool-mode" :data-tool="app.id" @contextmenu.self.prevent>
    <div class="content">
      <CustomToolView v-if="app.custom" :tool="app.custom" />
      <component :is="content" v-else-if="content" />
    </div>
    <div class="edge" data-testid="tool-mode-edge" @mouseenter="wake" @mousemove="wake">
      <button
        class="handle"
        :class="{ shown: !visible }"
        data-testid="tool-mode-handle"
        title="显示顶部栏"
        aria-label="显示顶部栏"
        @click="summon"
      />
    </div>
    <div
      class="bar glass"
      :class="{ visible }"
      data-testid="tool-mode-bar"
      @mouseenter="enter"
      @mouseleave="leave"
      @focusin="wake"
    >
      <button class="back" data-testid="tool-mode-back" title="返回桌面" @click="route.clear()">
        <ArrowLeft :size="13" :stroke-width="2.4" /> 返回桌面
      </button>
      <span class="sep" />
      <AppIcon :icon="app.icon" :color="app.color" :size="18" />
      <span class="name" data-testid="tool-mode-name">{{ app.name }}</span>
      <button class="close" data-testid="tool-mode-close" title="关闭顶部栏（点击顶部小横线或按 Esc 可再次显示）" aria-label="关闭顶部栏" @click="dismiss">
        <X :size="12" :stroke-width="2.6" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.tool-mode {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--window-content);
}
.content {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.edge {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  height: 6px;
  display: flex;
  justify-content: center;
}
.handle {
  all: unset;
  position: absolute;
  top: 0;
  width: 64px;
  height: 16px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.3s;
}
.handle::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  top: 4px;
  height: 4px;
  border-radius: 2px;
  background: var(--text-dim);
}
.handle.shown {
  opacity: 0.5;
}
.handle.shown:hover {
  opacity: 0.9;
}
.bar {
  position: absolute;
  top: 8px;
  left: 50%;
  z-index: 21;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 6px 0 6px;
  border-radius: 15px;
  background: var(--menu-bg);
  border: 0.5px solid var(--border);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.22);
  font-size: 12.5px;
  color: var(--text);
  opacity: 0;
  transform: translate(-50%, -14px);
  pointer-events: none;
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.bar.visible {
  opacity: 1;
  transform: translateX(-50%);
  pointer-events: auto;
}
.back {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 12px;
  cursor: default;
  font-size: 12.5px;
}
.back:hover {
  background: var(--control-hover);
}
.close {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-left: 2px;
  border-radius: 50%;
  color: var(--text-dim);
  cursor: pointer;
}
.close:hover {
  background: var(--control-hover);
  color: var(--text);
}
.sep {
  width: 1px;
  height: 14px;
  background: var(--border);
}
.name {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
</style>
