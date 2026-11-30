<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'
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
const visible = ref(true)
const hovering = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function wake() {
  visible.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!hovering.value) visible.value = false
  }, HIDE_DELAY)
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
  if (e.clientY < 56) wake()
}
function onKey(e: KeyboardEvent) {
  if (e.altKey || e.key === 'Escape') wake()
}

onMounted(() => {
  wake()
  window.addEventListener('mousemove', onMove, { passive: true })
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('mousemove', onMove)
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
    <div class="hit" data-testid="tool-mode-hit" @mouseenter="enter" @mouseleave="leave" @focusin="wake">
      <div class="handle" :class="{ shown: !visible }" />
      <div class="bar glass" :class="{ visible }" data-testid="tool-mode-bar">
        <button class="back" data-testid="tool-mode-back" title="返回桌面" @click="route.clear()">
          <ArrowLeft :size="13" :stroke-width="2.4" /> 返回桌面
        </button>
        <span class="sep" />
        <AppIcon :icon="app.icon" :color="app.color" :size="18" />
        <span class="name" data-testid="tool-mode-name">{{ app.name }}</span>
      </div>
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
.hit {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 20;
  width: 320px;
  height: 52px;
  transform: translateX(-50%);
  display: flex;
  justify-content: center;
}
.handle {
  position: absolute;
  top: 4px;
  width: 44px;
  height: 4px;
  border-radius: 2px;
  background: var(--text-dim);
  opacity: 0;
  transition: opacity 0.3s;
}
.handle.shown {
  opacity: 0.45;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  margin-top: 8px;
  padding: 0 12px 0 6px;
  border-radius: 15px;
  background: var(--menu-bg);
  border: 0.5px solid var(--border);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.22);
  font-size: 12.5px;
  color: var(--text);
  opacity: 0;
  transform: translateY(-14px);
  pointer-events: none;
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.bar.visible {
  opacity: 1;
  transform: none;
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
