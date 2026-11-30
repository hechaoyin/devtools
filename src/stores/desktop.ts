import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { loadJson, saveJson, STORAGE_KEYS } from '@/lib/storage'
import { useAppsStore } from './apps'
import { clampGroupPos, findFreeSlot, useGroupsStore } from './groups'
import { arrangeSlots, orderByPosition, type ArrangeMode } from '@/lib/arrange'
import type { DesktopItem } from '@/types'

function sanitizeItems(raw: unknown): DesktopItem[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: DesktopItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const it = item as Partial<DesktopItem>
    if (typeof it.appId !== 'string' || !it.appId || seen.has(it.appId)) continue
    if (typeof it.x !== 'number' || typeof it.y !== 'number' || !Number.isFinite(it.x) || !Number.isFinite(it.y)) continue
    seen.add(it.appId)
    out.push({ appId: it.appId, x: it.x, y: it.y })
  }
  return out
}

/** 直接放在桌面上的应用图标（与应用组并列），位置与列表持久化到 localStorage */
export const useDesktopStore = defineStore('desktop', () => {
  const apps = useAppsStore()
  const groups = useGroupsStore()

  const items = ref<DesktopItem[]>(sanitizeItems(loadJson<{ items?: unknown } | null>(STORAGE_KEYS.desktop, null)?.items))
  const selectedId = ref<string | null>(null)
  const draggingId = ref<string | null>(null)

  watch(items, () => saveJson(STORAGE_KEYS.desktop, { items: items.value }), { deep: true })

  /** 卸载或删除应用后，桌面上对应图标一并移除 */
  function prune() {
    const kept = items.value.filter((i) => apps.isInstalled(i.appId))
    if (kept.length !== items.value.length) items.value = kept
    if (selectedId.value && !kept.some((i) => i.appId === selectedId.value)) selectedId.value = null
  }
  prune()
  watch(() => [apps.order.length, apps.customTools.length, ...apps.order], prune)

  const has = (appId: string) => items.value.some((i) => i.appId === appId)

  /** 添加到桌面；传入 at 时以该点为图标中心，否则放到第一个空位 */
  function add(appId: string, at?: { x: number; y: number }): boolean {
    if (!apps.isInstalled(appId) || has(appId)) return false
    const vp = groups.viewport
    const occupied = [...groups.groups, ...items.value]
    const pos = at ? clampGroupPos(at.x - 48, at.y - 32, vp) : findFreeSlot(occupied, vp)
    items.value.push({ appId, x: pos.x, y: pos.y })
    return true
  }

  function remove(appId: string) {
    items.value = items.value.filter((i) => i.appId !== appId)
    if (selectedId.value === appId) selectedId.value = null
  }

  function toggle(appId: string) {
    if (has(appId)) remove(appId)
    else add(appId)
  }

  function moveTo(appId: string, x: number, y: number) {
    const it = items.value.find((i) => i.appId === appId)
    if (!it) return
    const p = clampGroupPos(x, y, groups.viewport)
    it.x = p.x
    it.y = p.y
  }

  function reclamp() {
    for (const it of items.value) {
      const p = clampGroupPos(it.x, it.y, groups.viewport)
      if (p.x !== it.x || p.y !== it.y) {
        it.x = p.x
        it.y = p.y
      }
    }
  }

  /** 把应用组与桌面应用图标统一整理成整齐的网格（按现有位置排序，四周留边距） */
  function arrange(mode: ArrangeMode) {
    const targets: { x: number; y: number }[] = [...groups.groups, ...items.value]
    const ordered = orderByPosition(targets, mode)
    const slots = arrangeSlots(ordered.length, groups.viewport, mode)
    ordered.forEach((t, i) => {
      t.x = slots[i].x
      t.y = slots[i].y
    })
    groups.closePopover()
  }

  return { arrange, items, selectedId, draggingId, has, add, remove, toggle, moveTo, reclamp, prune }
})
