<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { handleSegmentKey, type FieldLayout } from './segmentedField'

const props = defineProps<{
  modelValue: string[]
  layout: FieldLayout
  /** 跳到下一段的键，如日期 `['-', 'Enter']`、时间 `[':', 'Enter']` */
  advanceKeys: string[]
  testid?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [parts: string[]]
  pasteText: [text: string]
  /** 最后一段输满或按跳段键 / 右方向键 */
  exitForward: []
  /** 第一段再退格或左方向键 */
  exitBackward: []
}>()

const typed = ref(0)
const els = ref<(HTMLInputElement | null)[]>([])

function setEl(el: Element | null, index: number) {
  els.value[index] = el as HTMLInputElement | null
}

function focusIndex(index: number) {
  typed.value = 0
  nextTick(() => {
    const el = els.value[index]
    if (!el) return
    el.focus({ preventScroll: true })
    el.select()
  })
}

/** 供父组件在粘贴/选器后聚焦某一段 */
function focusSegment(index: number) {
  focusIndex(Math.max(0, Math.min(index, props.layout.widths.length - 1)))
}

defineExpose({ focusSegment })

function onKeydown(index: number, e: KeyboardEvent) {
  const r = handleSegmentKey(
    props.modelValue,
    props.layout,
    index,
    typed.value,
    e.key,
    props.advanceKeys,
  )
  if (!r.handled) return
  e.preventDefault()
  emit('update:modelValue', r.parts)
  typed.value = r.typed

  if (r.exitForward) {
    // 先写回当前段显示，再交给父级跳到下一组（如日 → 时）
    const cur = els.value[index]
    if (cur) cur.value = r.parts[index] ?? ''
    emit('exitForward')
    return
  }
  if (r.exitBackward) {
    emit('exitBackward')
    return
  }

  // 每段是独立 input：滚位后选中该段全文；跳段则 focus 下一段。
  // 同步写 DOM，避免等 Vue :value patch 时把光标甩到该框末尾却未选中。
  const target = els.value[r.segment]
  if (target) {
    target.value = r.parts[r.segment] ?? ''
    if (document.activeElement !== target) target.focus({ preventScroll: true })
    target.select()
  }
  nextTick(() => {
    const el = els.value[r.segment]
    if (!el) return
    if (document.activeElement !== el) el.focus({ preventScroll: true })
    el.select()
  })
}

function onFocus(index: number) {
  typed.value = 0
  nextTick(() => els.value[index]?.select())
}

function onBeforeInput(e: Event) {
  const ie = e as InputEvent
  if (ie.inputType === 'insertFromPaste' || ie.inputType === 'insertFromDrop') return
  e.preventDefault()
}

function onPaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  if (!text) return
  e.preventDefault()
  emit('pasteText', text)
}
</script>

<template>
  <div class="seg-box mono" :data-testid="testid">
    <template v-for="(width, i) in layout.widths" :key="i">
      <input
        :ref="(el) => setEl(el as Element | null, i)"
        class="seg-input"
        :style="{ width: `${width + 1}ch` }"
        :value="modelValue[i]"
        :data-testid="testid ? `${testid}-${i}` : undefined"
        inputmode="numeric"
        autocomplete="off"
        spellcheck="false"
        @keydown="onKeydown(i, $event)"
        @focus="onFocus(i)"
        @beforeinput="onBeforeInput"
        @paste="onPaste"
      />
      <span v-if="i < layout.separators.length" class="sep" aria-hidden="true">{{ layout.separators[i] }}</span>
    </template>
  </div>
</template>

<style scoped>
.seg-box {
  display: inline-flex;
  align-items: center;
  gap: 0;
  flex: 1;
  min-width: 140px;
  box-sizing: border-box;
  padding: 5px 30px 5px 9px;
  border-radius: 6px;
  border: 0.5px solid var(--border);
  background: var(--input-bg);
  color: var(--text);
}
.seg-box:focus-within {
  box-shadow: 0 0 0 3px var(--accent-soft);
  border-color: var(--accent);
}
.seg-input {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: none;
  min-width: 0;
}
.sep {
  color: var(--text-dim);
  user-select: none;
  padding: 0 1px;
}
</style>
