import { useAppsStore } from '@/stores/apps'
import { useRouteStore } from '@/stores/route'
import { useUiStore } from '@/stores/ui'
import { useWindowsStore } from '@/stores/windows'
import { buildToolHash } from '@/lib/deeplink'

/**
 * 供工具组件使用的轻量启动函数。桌面里打开窗口；纯工具模式下在当前标签页切换到目标工具，
 * 且不会实例化窗口等桌面 store，避免改写已保存的桌面状态。
 */
export function useLaunch() {
  const apps = useAppsStore()
  const route = useRouteStore()

  return function launch(appId: string) {
    const app = apps.resolveInstalled(appId)
    if (!app) return
    if (route.link?.mode === 'app') {
      location.hash = buildToolHash(appId, 'app')
      return
    }
    useUiStore().closeLaunchpad()
    useWindowsStore().open(app)
  }
}
