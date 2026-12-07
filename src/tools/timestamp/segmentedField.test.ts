import { describe, expect, it } from 'vitest'
import {
  DATE_LAYOUT,
  TIME_LAYOUT,
  formatParts,
  handleSegmentKey,
  parseParts,
  rollDigitInto,
  rollDigitOut,
  segmentAtCaret,
  segmentRange,
} from './segmentedField'

describe('segmentedField', () => {
  it('数字从右滚入', () => {
    expect(rollDigitInto('2026', 4, '2')).toBe('0262')
    expect(rollDigitInto('0262', 4, '0')).toBe('2620')
    expect(rollDigitInto('12', 2, '0')).toBe('20')
    expect(rollDigitInto('20', 2, '2')).toBe('02')
  })

  it('退格从右移出', () => {
    expect(rollDigitOut('0262', 4)).toBe('0026')
    expect(rollDigitOut('02', 2)).toBe('00')
  })

  it('格式化与解析', () => {
    expect(formatParts(['2026', '12', '7'], DATE_LAYOUT)).toBe('2026-12-07')
    expect(parseParts('2026-12-07', DATE_LAYOUT)).toEqual(['2026', '12', '07'])
    expect(parseParts('20261207', DATE_LAYOUT)).toEqual(['2026', '12', '07'])
    expect(formatParts(['0', '2', '34'], TIME_LAYOUT)).toBe('00:02:34')
  })

  it('段选区范围（滚位时选区应落在当前段，而非整框末尾 10）', () => {
    expect(segmentRange(DATE_LAYOUT, 0)).toEqual({ start: 0, end: 4 })
    expect(segmentRange(DATE_LAYOUT, 1)).toEqual({ start: 5, end: 7 })
    expect(segmentRange(DATE_LAYOUT, 2)).toEqual({ start: 8, end: 10 })
    // 年段内连续输入：选区始终是 0–4，不会是末尾
    let parts = ['2026', '12', '07']
    let segment = 0
    let typed = 0
    for (const key of ['2', '0', '2']) {
      const r = handleSegmentKey(parts, DATE_LAYOUT, segment, typed, key, ['-', 'Enter'])
      parts = r.parts
      segment = r.segment
      typed = r.typed
      expect(segment).toBe(0)
      expect(segmentRange(DATE_LAYOUT, segment)).toEqual({ start: 0, end: 4 })
    }
    // 满 4 位才跳到月段 5–7
    const r = handleSegmentKey(parts, DATE_LAYOUT, segment, typed, '6', ['-', 'Enter'])
    expect(r.segment).toBe(1)
    expect(segmentRange(DATE_LAYOUT, r.segment)).toEqual({ start: 5, end: 7 })
    expect(segmentAtCaret(DATE_LAYOUT, 0)).toBe(0)
    expect(segmentAtCaret(DATE_LAYOUT, 4)).toBe(0)
    expect(segmentAtCaret(DATE_LAYOUT, 5)).toBe(1)
    expect(segmentAtCaret(DATE_LAYOUT, 8)).toBe(2)
  })

  it('年段连续输入满 4 位后跳到月，不会整串重分段成 2026-00-22', () => {
    let parts = ['2026', '02', '22']
    let segment = 0
    let typed = 0

    const type = (key: string) => {
      const r = handleSegmentKey(parts, DATE_LAYOUT, segment, typed, key, ['-', 'Enter'])
      parts = r.parts
      segment = r.segment
      typed = r.typed
      return r
    }

    // 用户反馈的错误路径：在年段输入 202602 不应得到 2026-00-22
    type('2')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('0262-02-22')
    type('0')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('2620-02-22')
    type('2')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('6202-02-22')
    type('6')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('2026-02-22')
    expect(segment).toBe(1)
    expect(typed).toBe(0)

    type('0')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('2026-20-22')
    type('2')
    expect(formatParts(parts, DATE_LAYOUT)).toBe('2026-02-22')
    expect(segment).toBe(2)
  })

  it('按 - 或 Enter 跳到下一段', () => {
    let r = handleSegmentKey(['2026', '12', '07'], DATE_LAYOUT, 0, 0, '-', ['-', 'Enter'])
    expect(r.segment).toBe(1)
    r = handleSegmentKey(r.parts, DATE_LAYOUT, r.segment, r.typed, 'Enter', ['-', 'Enter'])
    expect(r.segment).toBe(2)
  })

  it('日段输满或跳段键应 exitForward（供跳到时）', () => {
    const full = handleSegmentKey(['2026', '12', '0'], DATE_LAYOUT, 2, 1, '7', ['-', 'Enter'])
    expect(full.exitForward).toBe(true)
    expect(full.parts[2]).toBe('07')

    const viaKey = handleSegmentKey(['2026', '12', '07'], DATE_LAYOUT, 2, 0, '-', ['-', 'Enter'])
    expect(viaKey.exitForward).toBe(true)

    const viaEnter = handleSegmentKey(['2026', '12', '07'], DATE_LAYOUT, 2, 0, 'Enter', ['-', 'Enter'])
    expect(viaEnter.exitForward).toBe(true)
  })

  it('时间段同理：冒号跳段', () => {
    let parts = ['00', '02', '34']
    let segment = 0
    let typed = 0
    const type = (key: string) => {
      const r = handleSegmentKey(parts, TIME_LAYOUT, segment, typed, key, [':', 'Enter'])
      parts = r.parts
      segment = r.segment
      typed = r.typed
    }
    type('1')
    type('5')
    expect(formatParts(parts, TIME_LAYOUT)).toBe('15:02:34')
    expect(segment).toBe(1)
    type(':')
    expect(segment).toBe(2)
  })
})
