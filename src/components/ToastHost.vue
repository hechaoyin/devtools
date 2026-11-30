<script setup lang="ts">
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <Transition name="toast">
    <div v-if="ui.toast" :key="ui.toast.id" class="toast glass" role="status" data-testid="toast">{{ ui.toast.text }}</div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: 120px;
  z-index: 100001;
  transform: translateX(-50%);
  padding: 8px 16px;
  border-radius: 10px;
  background: var(--menu-bg);
  border: 0.5px solid var(--border);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  color: var(--text);
  font-size: 13px;
  pointer-events: none;
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
