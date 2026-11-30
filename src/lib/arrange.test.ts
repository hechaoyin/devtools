import { describe, expect, it } from 'vitest'
import { arrangeSlots, orderByPosition } from './arrange'
import { ARRANGE_GAP_X, ARRANGE_GAP_Y, ARRANGE_MARGIN, DOCK_RESERVED, GROUP_H, GROUP_W, MENU_BAR_HEIGHT } from './layout'

const VP = { w: 1280, h: 800 }

describe('arrangeSlots', () => {
  it('从左到右：先填满一行再换行，第一个图标在左上角并留出边距', () => {
    const s = arrangeSlots(20, VP, 'row')
    expect(s[0]).toEqual({ x: ARRANGE_MARGIN, y: MENU_BAR_HEIGHT + ARRANGE_MARGIN })
    expect(s[1].y).toBe(s[0].y)
    expect(s[1].x).toBe(s[0].x + GROUP_W + ARRANGE_GAP_X)
    const cols = s.filter((p) => p.y === s[0].y).length
    expect(cols).toBeGreaterThan(1)
    expect(s[cols]).toEqual({ x: s[0].x, y: s[0].y + GROUP_H + ARRANGE_GAP_Y })
  })

  it('从上到下：先填满一列再到右侧下一列', () => {
    const s = arrangeSlots(20, VP, 'column')
    expect(s[0]).toEqual({ x: ARRANGE_MARGIN, y: MENU_BAR_HEIGHT + ARRANGE_MARGIN })
    expect(s[1].x).toBe(s[0].x)
    expect(s[1].y).toBe(s[0].y + GROUP_H + ARRANGE_GAP_Y)
    const rows = s.filter((p) => p.x === s[0].x).length
    expect(rows).toBeGreaterThan(1)
    expect(s[rows]).toEqual({ x: s[0].x + GROUP_W + ARRANGE_GAP_X, y: s[0].y })
  })

  it('所有位置都在边距之内，不压菜单栏和 Dock，且互不重叠', () => {
    for (const mode of ['row', 'column'] as const) {
      const s = arrangeSlots(12, VP, mode)
      for (const p of s) {
        expect(p.x).toBeGreaterThanOrEqual(ARRANGE_MARGIN)
        expect(p.x + GROUP_W).toBeLessThanOrEqual(VP.w - ARRANGE_MARGIN)
        expect(p.y).toBeGreaterThanOrEqual(MENU_BAR_HEIGHT + ARRANGE_MARGIN)
        expect(p.y + GROUP_H).toBeLessThanOrEqual(VP.h - DOCK_RESERVED)
      }
      for (let i = 0; i < s.length; i++)
        for (let j = i + 1; j < s.length; j++) expect(s[i].x !== s[j].x || s[i].y !== s[j].y).toBe(true)
    }
  })

  it('视口很小时至少保留一行一列', () => {
    expect(arrangeSlots(3, { w: 100, h: 100 }, 'row')).toHaveLength(3)
  })
})

describe('orderByPosition', () => {
  const items = [
    { n: 'a', x: 500, y: 40 },
    { n: 'b', x: 40, y: 300 },
    { n: 'c', x: 40, y: 50 },
    { n: 'd', x: 300, y: 44 },
  ]
  it('从左到右按行再按列', () => {
    expect(orderByPosition(items, 'row').map((i) => i.n)).toEqual(['c', 'd', 'a', 'b'])
  })
  it('从上到下按列再按行', () => {
    expect(orderByPosition(items, 'column').map((i) => i.n)).toEqual(['c', 'b', 'd', 'a'])
  })
  it('不修改原数组', () => {
    const copy = [...items]
    orderByPosition(items, 'row')
    expect(items).toEqual(copy)
  })
})
