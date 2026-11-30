import { ARRANGE_GAP_X, ARRANGE_GAP_Y, ARRANGE_MARGIN, DOCK_RESERVED, GROUP_H, GROUP_W, MENU_BAR_HEIGHT } from './layout'

export type ArrangeMode = 'row' | 'column'

export interface Point {
  x: number
  y: number
}

interface Viewport {
  w: number
  h: number
}

const CELL_W = GROUP_W + ARRANGE_GAP_X
const CELL_H = GROUP_H + ARRANGE_GAP_Y

/** 可摆放区域：四周留边距，顶部避开菜单栏，底部避开 Dock */
function area(vp: Viewport) {
  const left = ARRANGE_MARGIN
  const top = MENU_BAR_HEIGHT + ARRANGE_MARGIN
  const width = vp.w - ARRANGE_MARGIN * 2
  const height = vp.h - DOCK_RESERVED - ARRANGE_MARGIN - top
  return {
    left,
    top,
    cols: Math.max(1, Math.floor((width + ARRANGE_GAP_X) / CELL_W)),
    rows: Math.max(1, Math.floor((height + ARRANGE_GAP_Y) / CELL_H)),
  }
}

/** 第 i 个图标的目标位置：row = 从左到右、满一行换到下一行；column = 从上到下、满一列换到右侧下一列 */
export function arrangeSlots(count: number, vp: Viewport, mode: ArrangeMode): Point[] {
  const a = area(vp)
  const out: Point[] = []
  for (let i = 0; i < count; i++) {
    const col = mode === 'row' ? i % a.cols : Math.floor(i / a.rows)
    const row = mode === 'row' ? Math.floor(i / a.cols) : i % a.rows
    out.push({ x: a.left + col * CELL_W, y: a.top + row * CELL_H })
  }
  return out
}

/**
 * 按当前所处的位置给图标排队，让整理后的相对顺序尽量贴近原来的视觉顺序：
 * 从左到右先看行（y）再看列（x），从上到下先看列（x）再看行（y）。
 * 位置落在同一格子范围内视为同一行/列。
 */
export function orderByPosition<T extends Point>(items: T[], mode: ArrangeMode): T[] {
  const band = (v: number, size: number) => Math.round(v / size)
  const key = (p: Point) => (mode === 'row' ? [band(p.y, CELL_H), p.x, p.y] : [band(p.x, CELL_W), p.y, p.x])
  return items
    .map((item, i) => ({ item, i, k: key(item) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i)
    .map((e) => e.item)
}
