<script setup lang="ts">
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { useClock } from '@/lib/useClock'
import { Calendar, Check, Clock, Copy } from 'lucide-vue-next'
import {
  detectUnit,
  formatDate,
  formatIso,
  formatOffset,
  extractDigits,
  parseDateString,
  parseDateTimeParts,
  relativeTime,
  segmentDateDigits,
  segmentTimeDigits,
  timestampToDate,
  zoneOffset,
  ZONES,
  type TimeUnit,
} from './logic'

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

// 日期 → 时间戳（日期 / 时间分字段）
const pad = (n: number) => String(n).padStart(2, '0')
const initial = new Date()
const datePart = ref(
  `${initial.getFullYear()}-${pad(initial.getMonth() + 1)}-${pad(initial.getDate())}`,
)
const timePart = ref(`${pad(initial.getHours())}:${pad(initial.getMinutes())}:${pad(initial.getSeconds())}`)
const inZoneId = ref('local')

const dateInput = computed(() => {
  const d = datePart.value.trim()
  const t = timePart.value.trim()
  if (!d) return ''
  return t ? `${d} ${t}` : d
})
const parsed = computed(() => parseDateString(dateInput.value, zoneOf(inZoneId.value)))

const datePickerEl = ref<HTMLInputElement | null>(null)
const timePickerEl = ref<HTMLInputElement | null>(null)

function useNowTs() {
  tsInput.value = String(Math.floor(Date.now() / 1000))
}

function onDateTyped(e: Event) {
  const el = e.target as HTMLInputElement
  datePart.value = segmentDateDigits(el.value)
}

function onTimeTyped(e: Event) {
  const el = e.target as HTMLInputElement
  timePart.value = segmentTimeDigits(el.value)
}

function onDatePaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  const parts = parseDateTimeParts(text)
  if (parts?.hasBoth) {
    e.preventDefault()
    datePart.value = parts.date
    timePart.value = parts.time
    return
  }
  if (parts?.date) {
    e.preventDefault()
    datePart.value = parts.date
    return
  }
  if (parts?.time) {
    e.preventDefault()
    timePart.value = parts.time
    return
  }
  const digits = extractDigits(text, 8)
  if (!digits) return
  e.preventDefault()
  datePart.value = segmentDateDigits(digits)
}

function onTimePaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  const parts = parseDateTimeParts(text)
  if (parts?.hasBoth) {
    e.preventDefault()
    datePart.value = parts.date
    timePart.value = parts.time
    return
  }
  if (parts?.time) {
    e.preventDefault()
    timePart.value = parts.time
    return
  }
  if (parts?.date) {
    e.preventDefault()
    datePart.value = parts.date
    return
  }
  const digits = extractDigits(text, 6)
  if (!digits) return
  e.preventDefault()
  timePart.value = segmentTimeDigits(digits)
}

function openDatePicker() {
  const el = datePickerEl.value
  if (!el) return
  el.value = /^\d{4}-\d{2}-\d{2}$/.test(datePart.value) ? datePart.value : ''
  try {
    el.showPicker()
  } catch {
    el.click()
  }
}

function openTimePicker() {
  const el = timePickerEl.value
  if (!el) return
  el.value = /^\d{2}:\d{2}:\d{2}$/.test(timePart.value)
    ? timePart.value
    : /^\d{2}:\d{2}$/.test(timePart.value)
      ? `${timePart.value}:00`
      : ''
  try {
    el.showPicker()
  } catch {
    el.click()
  }
}

function onDatePicked(e: Event) {
  const v = (e.target as HTMLInputElement).value
  if (v) datePart.value = v
}

function onTimePicked(e: Event) {
  const v = (e.target as HTMLInputElement).value
  if (!v) return
  // type=time 可能返回 HH:mm 或 HH:mm:ss
  timePart.value = /^\d{2}:\d{2}:\d{2}$/.test(v) ? v : `${v}:00`.slice(0, 8)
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
              :value="datePart"
              class="field mono"
              placeholder="YYYY-MM-DD"
              data-testid="date-input"
              spellcheck="false"
              @input="onDateTyped"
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
              :value="timePart"
              class="field mono"
              placeholder="HH:mm:ss"
              data-testid="time-input"
              spellcheck="false"
              @input="onTimeTyped"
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
