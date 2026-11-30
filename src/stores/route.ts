import { ref } from 'vue'
import { defineStore } from 'pinia'
import { parseToolLink, type ToolLink } from '@/lib/deeplink'

/** 监听 location.hash 的直达链接；不使用 vue-router，纯静态托管无需服务端回退 */
export const useRouteStore = defineStore('route', () => {
  const link = ref<ToolLink | null>(parseToolLink(location.hash))

  window.addEventListener('hashchange', () => {
    link.value = parseToolLink(location.hash)
  })

  /** 清掉 hash 回到普通桌面，不触发页面刷新，也不留下空的 `#` */
  function clear() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    link.value = null
  }

  return { link, clear }
})
