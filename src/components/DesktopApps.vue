<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { useAppsStore } from '@/stores/apps'
import { useDesktopStore } from '@/stores/desktop'
import { useGroupsStore } from '@/stores/groups'
import { useUiStore } from '@/stores/ui'
import { useActions } from '@/lib/actions'
import { onClickOutside } from '@vueuse/core'
import { ref } from 'vue'
import { GROUP_H, GROUP_ICON, GROUP_W } from '@/lib/layout'

const apps = useAppsStore()
const desktop = useDesktopStore()
const groups = useGroupsStore()
const ui = useUiStore()
const { launch, desktopItemContextMenu } = useActions()

const root = ref<HTMLElement>()
onClickOutside(root, () => (desktop.selectedId = null))

const entries = computed(() =>
  desktop.items
    .map((it) => ({ item: it, app: apps.resolve(it.appId) }))
    .filter((e): e is { item: typeof e.item; app: NonNullable<typeof e.app> } => !!e.app),
)

const DRAG_THRESHOLD = 4
let drag: { sx: number; sy: number; ox: number; oy: number; active: boolean } | null = null

function onDown(e: PointerEvent, appId: string, x: number, y: number) {
  if (e.button !== 0) return
  desktop.selectedId = appId
  groups.closePopover()
  drag = { sx: e.clientX, sy: e.clientY, ox: x, oy: y, active: false }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onMove(e: PointerEvent, appId: string) {
  if (!drag) return
  const dx = e.clientX - drag.sx
  const dy = e.clientY - drag.sy
  if (!drag.active) {
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    drag.active = true
    desktop.draggingId = appId
  }
  desktop.moveTo(appId, drag.ox + dx, drag.oy + dy)
}

function onUp(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
  drag = null
  desktop.draggingId = null
}

function onContextMenu(e: MouseEvent, appId: string) {
  desktop.selectedId = appId
  groups.closePopover()
  ui.showContextMenu(e.clientX, e.clientY, desktopItemContextMenu(appId))
}
</script>

<template>
  <div ref="root" class="desktop-apps" data-testid="desktop-apps">
    <div
      v-for="{ item, app } in entries"
      :key="item.appId"
      class="item"
      :class="{ selected: desktop.selectedId === item.appId, dragging: desktop.draggingId === item.appId }"
      :style="{ left: `${item.x}px`, top: `${item.y}px`, width: `${GROUP_W}px`, height: `${GROUP_H}px` }"
      :data-desktop-app="item.appId"
      :data-testid="`desktop-app-${item.appId}`"
      :title="app.name"
      @pointerdown="onDown($event, item.appId, item.x, item.y)"
      @pointermove="onMove($event, item.appId)"
      @pointerup="onUp"
      @pointercancel="onUp"
      @dblclick="launch(item.appId)"
      @contextmenu.prevent.stop="onContextMenu($event, item.appId)"
    >
      <div class="tile"><AppIcon :icon="app.icon" :color="app.color" :size="GROUP_ICON" /></div>
      <span class="label">{{ app.name }}</span>
    </div>
  </div>
</template>

<style scoped>
.desktop-apps {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
.item {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding-top: 4px;
  box-sizing: border-box;
  cursor: default;
  touch-action: none;
  pointer-events: auto;
}
.tile {
  padding: 2px;
  border-radius: 16px;
  border: 1.5px solid transparent;
  transition: background 0.12s;
}
.item.selected .tile {
  background: rgba(255, 255, 255, 0.28);
  border-color: rgba(255, 255, 255, 0.5);
}
.item.dragging .tile {
  transform: scale(1.06);
  filter: drop-shadow(0 12px 22px rgba(0, 0, 0, 0.4));
}
.label {
  max-width: 92px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 16px;
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item.selected .label {
  background: var(--accent);
  text-shadow: none;
}
</style>
