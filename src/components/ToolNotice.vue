<script setup lang="ts">
import { computed } from 'vue'
import { Download, Home, SearchX } from 'lucide-vue-next'
import AppIcon from './AppIcon.vue'
import { useAppsStore } from '@/stores/apps'
import { useRouteStore } from '@/stores/route'
import { getBuiltin } from '@/tools/registry'

const props = defineProps<{ id: string; variant: 'page' | 'dialog' }>()
const emit = defineEmits<{ installed: []; back: [] }>()

const apps = useAppsStore()
const route = useRouteStore()

/** 内置但尚未安装的工具可一键安装；其余视为不存在 */
const builtin = computed(() => {
  const t = getBuiltin(props.id)
  return t && !apps.isInstalled(t.id) ? t : null
})

function install() {
  if (!builtin.value) return
  apps.install(builtin.value.id)
  emit('installed')
}

function back() {
  route.clear()
  emit('back')
}
</script>

<template>
  <div class="notice" :class="variant" data-testid="tool-notice" @contextmenu.prevent @mousedown.self="variant === 'dialog' && back()">
    <div class="card glass" role="alertdialog">
      <AppIcon v-if="builtin" :icon="builtin.icon" :color="builtin.color" :size="64" />
      <div v-else class="missing"><SearchX :size="30" :stroke-width="1.8" /></div>
      <h2 data-testid="notice-title">{{ builtin ? `「${builtin.name}」尚未安装` : '没有找到这个工具' }}</h2>
      <p class="dim" data-testid="notice-desc">
        <template v-if="builtin">这是内置工具，安装后即可使用。</template>
        <template v-else>链接里的工具 <code>{{ id }}</code> 不存在，可能已被卸载或删除，或是在其他浏览器里创建的自定义工具。</template>
      </p>
      <div class="actions">
        <button v-if="builtin" class="btn btn-primary" data-testid="notice-install" @click="install"><Download :size="14" /> 安装并打开</button>
        <button class="btn" data-testid="notice-back" @click="back"><Home :size="14" /> 返回桌面</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.notice {
  position: fixed;
  inset: 0;
  z-index: 99000;
  display: flex;
  align-items: center;
  justify-content: center;
}
.notice.page {
  background: var(--window-content);
}
.notice.dialog {
  background: rgba(0, 0, 0, 0.18);
}
.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 360px;
  padding: 28px 26px 22px;
  border-radius: 14px;
  text-align: center;
  background: var(--menu-bg);
  border: 0.5px solid var(--border);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.25);
}
.missing {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 15px;
  background: var(--control-hover);
  color: var(--text-dim);
}
h2 {
  margin: 6px 0 0;
  font-size: 17px;
}
p {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
}
.dim {
  color: var(--text-dim);
}
code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--control-hover);
  font-size: 12px;
  word-break: break-all;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.actions .btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
</style>
