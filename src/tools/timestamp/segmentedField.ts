/** 固定宽度分段输入：选中段后数字从右滚入，满位跳下一段 */

export interface FieldLayout {
  widths: number[]
  /** 段之间的分隔符，长度 = widths.length - 1 */
  separators: string[]
}

export const DATE_LAYOUT: FieldLayout = {
  widths: [4, 2, 2],
  separators: ['-', '-'],
}

export const TIME_LAYOUT: FieldLayout = {
  widths: [2, 2, 2],
  separators: [':', ':'],
}

export function normalizePart(part: string, width: number): string {
  return part.replace(/\D/g, '').padStart(width, '0').slice(-width)
}

export function formatParts(parts: string[], layout: FieldLayout): string {
  return layout.widths
    .map((w, i) => normalizePart(parts[i] ?? '', w))
    .reduce((acc, p, i) => acc + (i === 0 ? '' : layout.separators[i - 1]) + p, '')
}

/** 将已格式化字符串拆成各段；无法识别时用 0 填充 */
export function parseParts(value: string, layout: FieldLayout): string[] {
  const trimmed = value.trim()
  if (!trimmed) return layout.widths.map((w) => '0'.repeat(w))

  const sepPattern = layout.separators.map(escapeRegExp).join('|')
  const chunks = sepPattern ? trimmed.split(new RegExp(sepPattern)) : [trimmed]
  if (chunks.length === layout.widths.length && chunks.every((c) => /^\d+$/.test(c))) {
    return layout.widths.map((w, i) => normalizePart(chunks[i], w))
  }

  // 纯数字整值粘贴：按段宽依次切分（仅用于完整粘贴，非逐键输入）
  const digits = trimmed.replace(/\D/g, '')
  const total = layout.widths.reduce((a, b) => a + b, 0)
  if (digits.length >= total) {
    let offset = 0
    return layout.widths.map((w) => {
      const slice = digits.slice(offset, offset + w)
      offset += w
      return normalizePart(slice, w)
    })
  }

  return layout.widths.map((w, i) => normalizePart(chunks[i] ?? '', w))
}

export function segmentRange(layout: FieldLayout, index: number): { start: number; end: number } {
  let start = 0
  for (let i = 0; i < index; i++) {
    start += layout.widths[i] + layout.separators[i].length
  }
  return { start, end: start + layout.widths[index] }
}

/** 根据光标位置判断所在段（落在分隔符上时取右侧段） */
export function segmentAtCaret(layout: FieldLayout, caret: number): number {
  const last = layout.widths.length - 1
  for (let i = 0; i < layout.widths.length; i++) {
    const { start, end } = segmentRange(layout, i)
    if (caret >= start && caret <= end) return i
    if (i < layout.separators.length) {
      const sepEnd = end + layout.separators[i].length
      if (caret > end && caret <= sepEnd) return Math.min(i + 1, last)
    }
  }
  return last
}

/** 数字从右滚入：2026 + 2 → 0262 */
export function rollDigitInto(part: string, width: number, digit: string): string {
  const base = normalizePart(part, width)
  return (base.slice(1) + digit).slice(-width)
}

/** 退格：右侧移出一位，左侧补 0 */
export function rollDigitOut(part: string, width: number): string {
  const base = normalizePart(part, width)
  return ('0' + base.slice(0, -1)).slice(-width)
}

export interface SegmentKeyResult {
  parts: string[]
  segment: number
  typed: number
  /** 是否应阻止默认输入 */
  handled: boolean
  /** 已在最后一段且应跳出本组（满位 / 分隔键 / 右方向键） */
  exitForward?: boolean
  /** 已在第一段且应跳出到上一组（退格清空后 / 左方向键） */
  exitBackward?: boolean
}

/**
 * 处理分段字段按键。
 * advanceKeys：跳到下一段的键（日期为 `-`/`Enter`，时间为 `:`/`Enter`）
 */
export function handleSegmentKey(
  parts: string[],
  layout: FieldLayout,
  segment: number,
  typed: number,
  key: string,
  advanceKeys: string[],
): SegmentKeyResult {
  const next = parts.map((p, i) => normalizePart(p, layout.widths[i]))
  const last = layout.widths.length - 1

  if (/^\d$/.test(key)) {
    const width = layout.widths[segment]
    next[segment] = rollDigitInto(next[segment], width, key)
    const newTyped = typed + 1
    if (newTyped >= width && segment < last) {
      return { parts: next, segment: segment + 1, typed: 0, handled: true }
    }
    if (newTyped >= width && segment === last) {
      return { parts: next, segment, typed: newTyped, handled: true, exitForward: true }
    }
    return { parts: next, segment, typed: newTyped, handled: true }
  }

  if (advanceKeys.includes(key)) {
    if (segment < last) {
      return { parts: next, segment: segment + 1, typed: 0, handled: true }
    }
    return { parts: next, segment, typed, handled: true, exitForward: true }
  }

  if (key === 'Backspace') {
    const width = layout.widths[segment]
    const cur = next[segment]
    if (typed > 0 || cur !== '0'.repeat(width)) {
      next[segment] = rollDigitOut(cur, width)
      return { parts: next, segment, typed: Math.max(0, typed - 1), handled: true }
    }
    if (segment > 0) {
      return { parts: next, segment: segment - 1, typed: 0, handled: true }
    }
    return { parts: next, segment, typed, handled: true, exitBackward: true }
  }

  if (key === 'ArrowLeft') {
    if (segment > 0) return { parts: next, segment: segment - 1, typed: 0, handled: true }
    return { parts: next, segment, typed, handled: true, exitBackward: true }
  }

  if (key === 'ArrowRight') {
    if (segment < last) return { parts: next, segment: segment + 1, typed: 0, handled: true }
    return { parts: next, segment, typed, handled: true, exitForward: true }
  }

  if (key === 'Tab') {
    return { parts: next, segment, typed, handled: false }
  }

  // 其它可打印字符：吞掉，避免破坏格式
  if (key.length === 1) {
    return { parts: next, segment, typed, handled: true }
  }

  return { parts: next, segment, typed, handled: false }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
