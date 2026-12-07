<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useClipboard } from '@vueuse/core'
import { useClock } from '@/lib/useClock'
import { Calendar, Check, Clock, Copy } from 'lucide-vue-next'
import {
  detectUnit,
  formatDate,
  formatIso,
  formatOffset,
  parseDateString,
  parseDateTimeParts,
  relativeTime,
  timestampToDate,
  zoneOffset,
  ZONES,
  type TimeUnit,
} from './logic'
import {
  DATE_LAYOUT,
  TIME_LAYOUT,
  formatParts,
  handleSegmentKey,
  parseParts,
  segmentAtCaret,
  segmentRange,
  type FieldLayout,
} from './segmentedField'

const now = useClock()
const { copy, copied } = useClipboard({ copiedDuring: 1200 })
const copiedKey = ref('')

const zoneOf = (id: string) => ZONES.find((z) => z.id === id) ?? ZONES[0]

function doCopy(key: string, value: string) {
  copiedKey.value = key
  copy(value)
}

const localNowText = computed(() => formatDate(now.value, -now.value.getTimezoneOffset()))

// 时间戳 → 日期
const tsInput = ref(String(Math.floor(Date.now() / 1000)))
const unitMode = ref<'auto' | TimeUnit>('auto')
const outZoneId = ref('local')

const tsDate = computed(() => {
  const raw = tsInput.value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return null
  const n = Number(raw)
  return timestampToDate(n, unitMode.value === 'auto' ? detectUnit(n) : unitMode.value)
})
const detected = computed(() => {
  const raw = tsInput.value.trim()
  return /^-?\d+(\.\d+)?$/.test(raw) ? (detectUnit(Number(raw)) === 's' ? '秒' : '毫秒') : ''
})
const tsRows = computed(() => {
  const d = tsDate.value
  if (!d) return []
  const out = zoneOf(outZoneId.value)
  const off = zoneOffset(out, d)
  return [
    { label: `${out.label}（UTC${formatOffset(off)}）`, value: formatDate(d, off, true), id: 'main' },
    { label: 'UTC', value: formatDate(d, 0, true), id: 'utc' },
    { label: 'ISO 8601', value: formatIso(d, off), id: 'iso' },
    { label: '相对现在', value: relativeTime(d, now.value), id: 'rel' },
  ]
})

// 日期 → 时间戳（分段滚位输入）
const pad = (n: number) => String(n).padStart(2, '0')
const initial = new Date()
const dateParts = ref(
  parseParts(
    `${initial.getFullYear()}-${pad(initial.getMonth() + 1)}-${pad(initial.getDate())}`,
    DATE_LAYOUT,
  ),
)
const timeParts = ref(
  parseParts(
    `${pad(initial.getHours())}:${pad(initial.getMinutes())}:${pad(initial.getSeconds())}`,
    TIME_LAYOUT,
  ),
)
const dateSeg = ref(0)
const dateTyped = ref(0)
const timeSeg = ref(0)
const timeTyped = ref(0)
const dateInputEl = ref<HTMLInputElement | null>(null)
const timeInputEl = ref<HTMLInputElement | null>(null)
const inZoneId = ref('local')

const datePart = computed(() => formatParts(dateParts.value, DATE_LAYOUT))
const timePart = computed(() => formatParts(timeParts.value, TIME_LAYOUT))
const dateInput = computed(() => `${datePart.value} ${timePart.value}`)
const parsed = computed(() => parseDateString(dateInput.value, zoneOf(inZoneId.value)))

const datePickerEl = ref<HTMLInputElement | null>(null)
const timePickerEl = ref<HTMLInputElement | null>(null)

function useNowTs() {
  tsInput.value = String(Math.floor(Date.now() / 1000))
}

function selectSegment(
  el: HTMLInputElement | null,
  layout: FieldLayout,
  index: number,
) {
  if (!el) return
  const { start, end } = segmentRange(layout, index)
  // 选中当前段；部分环境需要先 focus 才能稳住选区
  if (document.activeElement !== el) el.focus({ preventScroll: true })
  el.setSelectionRange(start, end)
}

/** Vue 写入 :value 会把光标甩到整框末尾；同步写 DOM 并在 patch/rAF 后再恢复段选区 */
function restoreSegmentSelection(
  el: HTMLInputElement | null,
  layout: FieldLayout,
  index: number,
  formatted: string,
) {
  if (el) {
    if (el.value !== formatted) el.value = formatted
    selectSegment(el, layout, index)
  }
  nextTick(() => {
    selectSegment(el, layout, index)
    requestAnimationFrame(() => selectSegment(el, layout, index))
  })
}

function applyDateSelection(index: number, resetTyped: boolean) {
  dateSeg.value = index
  if (resetTyped) dateTyped.value = 0
  restoreSegmentSelection(dateInputEl.value, DATE_LAYOUT, index, datePart.value)
}

function applyTimeSelection(index: number, resetTyped: boolean) {
  timeSeg.value = index
  if (resetTyped) timeTyped.value = 0
  restoreSegmentSelection(timeInputEl.value, TIME_LAYOUT, index, timePart.value)
}

// 值被 Vue patch 后若仍聚焦，强制把选区拉回当前段（避免停在整框末尾）
watch(
  [datePart, dateSeg],
  () => {
    const el = dateInputEl.value
    if (!el || document.activeElement !== el) return
    selectSegment(el, DATE_LAYOUT, dateSeg.value)
  },
  { flush: 'post' },
)
watch(
  [timePart, timeSeg],
  () => {
    const el = timeInputEl.value
    if (!el || document.activeElement !== el) return
    selectSegment(el, TIME_LAYOUT, timeSeg.value)
  },
  { flush: 'post' },
)

function onDateKeydown(e: KeyboardEvent) {
  const r = handleSegmentKey(
    dateParts.value,
    DATE_LAYOUT,
    dateSeg.value,
    dateTyped.value,
    e.key,
    ['-', 'Enter'],
  )
  if (!r.handled) return
  e.preventDefault()
  dateParts.value = r.parts
  dateSeg.value = r.segment
  dateTyped.value = r.typed
  restoreSegmentSelection(
    dateInputEl.value,
    DATE_LAYOUT,
    r.segment,
    formatParts(r.parts, DATE_LAYOUT),
  )
}

function onTimeKeydown(e: KeyboardEvent) {
  const r = handleSegmentKey(
    timeParts.value,
    TIME_LAYOUT,
    timeSeg.value,
    timeTyped.value,
    e.key,
    [':', 'Enter'],
  )
  if (!r.handled) return
  e.preventDefault()
  timeParts.value = r.parts
  timeSeg.value = r.segment
  timeTyped.value = r.typed
  restoreSegmentSelection(
    timeInputEl.value,
    TIME_LAYOUT,
    r.segment,
    formatParts(r.parts, TIME_LAYOUT),
  )
}

/** 鼠标聚焦时 focus 与 mouseup 会抢选区；mousedown 期间跳过 focus 恢复 */
const datePointerDown = ref(false)
const timePointerDown = ref(false)

function onDateMouseDown() {
  datePointerDown.value = true
}

function onTimeMouseDown() {
  timePointerDown.value = true
}

/** 用 mouseup：浏览器在 click 阶段还会改光标，会盖掉 keydown 里设的段选区 */
function onDateMouseUp() {
  datePointerDown.value = false
  const el = dateInputEl.value
  if (!el) return
  const caret = el.selectionStart ?? 0
  applyDateSelection(segmentAtCaret(DATE_LAYOUT, caret), true)
}

function onTimeMouseUp() {
  timePointerDown.value = false
  const el = timeInputEl.value
  if (!el) return
  const caret = el.selectionStart ?? 0
  applyTimeSelection(segmentAtCaret(TIME_LAYOUT, caret), true)
}

function onDateFocus() {
  if (datePointerDown.value) return
  applyDateSelection(dateSeg.value, true)
}

function onTimeFocus() {
  if (timePointerDown.value) return
  applyTimeSelection(timeSeg.value, true)
}

function onSegmentBeforeInput(e: Event) {
  // 键入由 keydown 处理；阻止浏览器默认插入/删除，否则会把光标甩到整框末尾。
  // 粘贴走 @paste，这里放行 insertFromPaste。
  const ie = e as InputEvent
  if (ie.inputType === 'insertFromPaste' || ie.inputType === 'insertFromDrop') return
  e.preventDefault()
}

function onDatePaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  const parts = parseDateTimeParts(text)
  if (parts?.hasBoth) {
    e.preventDefault()
    dateParts.value = parseParts(parts.date, DATE_LAYOUT)
    timeParts.value = parseParts(parts.time, TIME_LAYOUT)
    applyDateSelection(0, true)
    return
  }
  if (parts?.date) {
    e.preventDefault()
    dateParts.value = parseParts(parts.date, DATE_LAYOUT)
    applyDateSelection(0, true)
    return
  }
  if (parts?.time) {
    e.preventDefault()
    timeParts.value = parseParts(parts.time, TIME_LAYOUT)
    applyTimeSelection(0, true)
    return
  }
  // 完整 8 位日期数字等
  const parsedDate = parseParts(text, DATE_LAYOUT)
  if (text.replace(/\D/g, '').length > 0) {
    e.preventDefault()
    dateParts.value = parsedDate
    applyDateSelection(0, true)
  }
}

function onTimePaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  const parts = parseDateTimeParts(text)
  if (parts?.hasBoth) {
    e.preventDefault()
    dateParts.value = parseParts(parts.date, DATE_LAYOUT)
    timeParts.value = parseParts(parts.time, TIME_LAYOUT)
    applyTimeSelection(0, true)
    return
  }
  if (parts?.time) {
    e.preventDefault()
    timeParts.value = parseParts(parts.time, TIME_LAYOUT)
    applyTimeSelection(0, true)
    return
  }
  if (parts?.date) {
    e.preventDefault()
    dateParts.value = parseParts(parts.date, DATE_LAYOUT)
    applyDateSelection(0, true)
    return
  }
  if (text.replace(/\D/g, '').length > 0) {
    e.preventDefault()
    timeParts.value = parseParts(text, TIME_LAYOUT)
    applyTimeSelection(0, true)
  }
}

function openDatePicker() {
  const el = datePickerEl.value
  if (!el) return
  el.value = datePart.value
  try {
    el.showPicker()
  } catch {
    el.click()
  }
}

function openTimePicker() {
  const el = timePickerEl.value
  if (!el) return
  el.value = timePart.value
  try {
    el.showPicker()
  } catch {
    el.click()
  }
}

function onDatePicked(e: Event) {
  const v = (e.target as HTMLInputElement).value
  if (!v) return
  dateParts.value = parseParts(v, DATE_LAYOUT)
  applyDateSelection(0, true)
}

function onTimePicked(e: Event) {
  const v = (e.target as HTMLInputElement).value
  if (!v) return
  const normalized = /^\d{2}:\d{2}:\d{2}$/.test(v) ? v : `${v}:00`.slice(0, 8)
  timeParts.value = parseParts(normalized, TIME_LAYOUT)
  applyTimeSelection(0, true)
}
</script>

<template>
  <div class="tool-root" data-testid="tool-timestamp">
    <div class="scroll">
      <section class="card">
        <h4>当前时间</h4>
        <div class="now">
          <div>
            <span class="lbl">秒</span>
            <code class="mono big selectable" data-testid="ts-now-s">{{ Math.floor(now.getTime() / 1000) }}</code>
            <button class="btn btn-icon" title="复制" @click="doCopy('now-s', String(Math.floor(now.getTime() / 1000)))">
              <Check v-if="copied && copiedKey === 'now-s'" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
          <div>
            <span class="lbl">毫秒</span>
            <code class="mono big selectable">{{ now.getTime() }}</code>
            <button class="btn btn-icon" title="复制" @click="doCopy('now-ms', String(now.getTime()))">
              <Check v-if="copied && copiedKey === 'now-ms'" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
          <div>
            <span class="lbl">本地</span>
            <code
              class="mono dim selectable copyable"
              data-testid="ts-now-local"
              title="点击复制"
              @click="doCopy('now-local', localNowText)"
            >{{ localNowText }}</code>
            <button class="btn btn-icon" title="复制本地时间" @click="doCopy('now-local', localNowText)">
              <Check v-if="copied && copiedKey === 'now-local'" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
        </div>
      </section>

      <section class="card">
        <h4>时间戳 → 日期</h4>
        <div class="line">
          <input v-model="tsInput" class="field mono" placeholder="输入秒或毫秒时间戳" data-testid="ts-input" spellcheck="false" />
          <select v-model="unitMode" class="field" data-testid="ts-unit">
            <option value="auto">自动{{ detected ? `（${detected}）` : '' }}</option>
            <option value="s">秒</option>
            <option value="ms">毫秒</option>
          </select>
          <select v-model="outZoneId" class="field" data-testid="ts-out-zone">
            <option v-for="z in ZONES" :key="z.id" :value="z.id">{{ z.label }}</option>
          </select>
          <button class="btn" @click="useNowTs">此刻</button>
        </div>
        <div v-if="tsDate" class="rows" data-testid="ts-result">
          <div v-for="r in tsRows" :key="r.id" class="r">
            <span class="lbl">{{ r.label }}</span>
            <code class="mono selectable" :data-testid="`ts-out-${r.id}`">{{ r.value }}</code>
            <button v-if="r.id !== 'rel'" class="btn btn-icon" title="复制" @click="doCopy(`ts-${r.id}`, r.value)">
              <Check v-if="copied && copiedKey === `ts-${r.id}`" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
        </div>
        <p v-else class="err" data-testid="ts-error">{{ tsInput.trim() ? '无法识别的时间戳' : '请输入时间戳' }}</p>
      </section>

      <section class="card">
        <h4>日期 → 时间戳</h4>
        <div class="line">
          <div class="field-with-picker">
            <input
              ref="dateInputEl"
              :value="datePart"
              class="field mono"
              placeholder="YYYY-MM-DD"
              data-testid="date-input"
              spellcheck="false"
              @keydown="onDateKeydown"
              @beforeinput="onSegmentBeforeInput"
              @mousedown="onDateMouseDown"
              @mouseup="onDateMouseUp"
              @focus="onDateFocus"
              @paste="onDatePaste"
            />
            <button class="btn btn-icon picker-btn" type="button" title="选择日期" data-testid="date-picker-btn" @click="openDatePicker">
              <Calendar :size="13" />
            </button>
            <input
              ref="datePickerEl"
              type="date"
              class="native-picker"
              tabindex="-1"
              aria-hidden="true"
              data-testid="date-picker-native"
              @change="onDatePicked"
            />
          </div>
          <div class="field-with-picker">
            <input
              ref="timeInputEl"
              :value="timePart"
              class="field mono"
              placeholder="HH:mm:ss"
              data-testid="time-input"
              spellcheck="false"
              @keydown="onTimeKeydown"
              @beforeinput="onSegmentBeforeInput"
              @mousedown="onTimeMouseDown"
              @mouseup="onTimeMouseUp"
              @focus="onTimeFocus"
              @paste="onTimePaste"
            />
            <button class="btn btn-icon picker-btn" type="button" title="选择时间" data-testid="time-picker-btn" @click="openTimePicker">
              <Clock :size="13" />
            </button>
            <input
              ref="timePickerEl"
              type="time"
              step="1"
              class="native-picker"
              tabindex="-1"
              aria-hidden="true"
              data-testid="time-picker-native"
              @change="onTimePicked"
            />
          </div>
          <select v-model="inZoneId" class="field" data-testid="date-zone">
            <option v-for="z in ZONES" :key="z.id" :value="z.id">{{ z.label }}</option>
          </select>
        </div>
        <div v-if="parsed" class="rows">
          <div class="r">
            <span class="lbl">秒</span>
            <code class="mono selectable" data-testid="date-out-s">{{ Math.floor(parsed.getTime() / 1000) }}</code>
            <button class="btn btn-icon" title="复制" @click="doCopy('date-s', String(Math.floor(parsed.getTime() / 1000)))">
              <Check v-if="copied && copiedKey === 'date-s'" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
          <div class="r">
            <span class="lbl">毫秒</span>
            <code class="mono selectable" data-testid="date-out-ms">{{ parsed.getTime() }}</code>
            <button class="btn btn-icon" title="复制" @click="doCopy('date-ms', String(parsed.getTime()))">
              <Check v-if="copied && copiedKey === 'date-ms'" :size="12" />
              <Copy v-else :size="12" />
            </button>
          </div>
        </div>
        <p v-else class="err" data-testid="date-error">格式应为 YYYY-MM-DD 与 HH:mm:ss（时间可省略）</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.scroll {
  flex: 1;
  overflow: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.card {
  border: 0.5px solid var(--hairline);
  border-radius: 10px;
  padding: 12px 14px;
  background: var(--control-bg);
}
h4 {
  margin: 0 0 10px;
  font-size: 12.5px;
}
.line {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.line > .field.mono {
  flex: 1;
  min-width: 180px;
}
.field-with-picker {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 140px;
}
.field-with-picker .field {
  padding-right: 30px;
}
.picker-btn {
  position: absolute;
  right: 4px;
  z-index: 1;
}
.native-picker {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
  pointer-events: none;
  border: 0;
  padding: 0;
}
.now {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.now > div {
  display: flex;
  align-items: center;
  gap: 8px;
}
.big {
  font-size: 16px;
  font-weight: 600;
}
.lbl {
  width: 120px;
  flex: none;
  color: var(--text-dim);
  font-size: 12px;
}
.now .lbl {
  width: 36px;
}
.copyable {
  cursor: pointer;
}
.copyable:hover {
  color: var(--text);
}
.rows {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.r {
  display: flex;
  align-items: center;
  gap: 8px;
}
.r code {
  flex: 1;
  font-size: 12.5px;
}
.dim {
  color: var(--text-dim);
  font-size: 12px;
}
.err {
  color: #ff453a;
  margin: 10px 0 0;
  font-size: 12px;
}
</style>
