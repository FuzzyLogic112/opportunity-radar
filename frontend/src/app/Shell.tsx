/**
 * 登录后的外壳：唯一的工作台状态与实时连接、统一导航（桌面侧栏 / 手机底栏 + 更多）、
 * 顶栏、全局命令面板。今日工作台始终挂载（切走时隐藏），返回时保留筛选、批次、选中订单与滚动位置。
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { navigate, useRoute, VIEW_META, VIEWS, type View } from './router'
import { useBizNoticeFeed } from './notices'
import { RadarContext, useRadarStore } from '@/hooks/useRadarStore'
import { TopBar } from '@/components/layout/TopBar'
import { Workspace } from '@/components/layout/Workspace'
import { CommandPalette } from '@/components/overlays/CommandPalette'
import { SourcesDialog } from '@/components/overlays/SourcesDialog'
import { Icon } from '@/components/ui/Icon'
import { Skeleton } from '@/components/biz/ui'
import type { AuthUser } from '@/types/models'

const SourcesView = lazy(() => import('@/views/SourcesView'))
const ReviewView = lazy(() => import('@/views/ReviewView'))
const OrdersView = lazy(() => import('@/views/OrdersView'))
const ClientsView = lazy(() => import('@/views/ClientsView'))
const PaymentsView = lazy(() => import('@/views/PaymentsView'))
const DashboardView = lazy(() => import('@/views/DashboardView'))
const NotificationsView = lazy(() => import('@/views/NotificationsView'))
const SettingsView = lazy(() => import('@/views/SettingsView'))

const PAGES: Record<Exclude<View, 'workspace'>, React.LazyExoticComponent<() => React.JSX.Element>> = {
  sources: SourcesView, review: ReviewView, orders: OrdersView, clients: ClientsView,
  payments: PaymentsView, dashboard: DashboardView, notifications: NotificationsView, settings: SettingsView,
}
const MOBILE_TABS: View[] = ['workspace', 'review', 'orders', 'payments']

export function Shell({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const store = useRadarStore()
  const route = useRoute()
  const view = route.view
  const feed = useBizNoticeFeed()
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'dark')
  const [palette, setPalette] = useState(false)
  const [sources, setSources] = useState(false)
  const [more, setMore] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  const toggleTheme = useCallback(() => {
    const go = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      setTheme(next)
      try { localStorage.setItem('radar-theme', next) } catch { /* ignore */ }
    }
    const d = document as Document & { startViewTransition?: (f: () => void) => void }
    if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(go); else go()
  }, [])

  // 顶栏毛玻璃：任何滚动容器滚动时都生效
  useEffect(() => {
    const f = (e: Event) => {
      const t = e.target as HTMLElement | Document
      const top = t instanceof Document ? scrollY : (t as HTMLElement).scrollTop
      setScrolled(top > 8)
    }
    document.addEventListener('scroll', f, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', f, { capture: true })
  }, [])
  useEffect(() => { setScrolled(false); setMore(false); document.title = `${VIEW_META[view].label} · 商机雷达` }, [view])

  // 全局：⌘K 命令面板；Alt+1…9 切换页面
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); return }
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      if (e.altKey && !mod && !typing && /^[1-9]$/.test(e.code.replace('Digit', ''))) { e.preventDefault(); navigate(VIEWS[Number(e.code.replace('Digit', '')) - 1]) }
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [])

  const openLead = useCallback((id: number) => {
    if (view !== 'workspace' && !navigate('workspace')) return
    requestAnimationFrame(() => dispatchEvent(new CustomEvent('desk:open', { detail: id })))
  }, [view])

  const s = store
  const actions = useMemo(() => [
    ...VIEWS.map((v, i) => ({ title: `前往 ${VIEW_META[v].label}`, hint: `Alt+${i + 1}`, run: () => navigate(v) })),
    { title: '切换深浅色', run: toggleTheme },
    { title: '工作台：只看低竞争（≤10 人）', run: () => { navigate('workspace'); s.setQuery({ low: true }) } },
    { title: '工作台：只看有快款依据', run: () => { navigate('workspace'); s.setQuery({ fast: true }) } },
    { title: '工作台：按时薪最高排序', run: () => { navigate('workspace'); s.setQuery({ sort: 'rate' }) } },
    { title: '工作台：清除全部筛选', run: s.clearFilters },
    { title: '工作台：刷新数据', run: s.refresh },
    { title: '工作台：导出当前批次筛选为 CSV', run: () => void s.exportCsv() },
    { title: '查看本批平台与采集记录', run: () => setSources(true) },
    { title: '复制当前订单话术', run: () => { navigate('workspace'); dispatchEvent(new Event('radar:copy')) } },
    { title: '退出登录', run: onLogout },
  ], [s, toggleTheme, onLogout])

  const Page = view === 'workspace' ? null : PAGES[view]
  const badge = (v: View) => (v === 'notifications' && feed?.unread ? feed.unread : 0)

  return (
    <RadarContext.Provider value={store}>
      <nav className="rail" aria-label="主导航">
        {VIEWS.map((v, i) => (
          <button key={v} type="button" className={'rail-i' + (VIEW_META[v].group === 2 && VIEWS[i - 1] && VIEW_META[VIEWS[i - 1]].group !== 2 ? ' sep' : '')}
            aria-current={view === v ? 'page' : undefined} title={`${VIEW_META[v].label}（Alt+${i + 1}）`} onClick={() => navigate(v)}>
            <span className="ri"><Icon name={VIEW_META[v].icon} size={18} />{badge(v) > 0 && <b className="rb">{badge(v)}</b>}</span>
            <span className="rl">{VIEW_META[v].short}</span>
          </button>
        ))}
      </nav>
      <div className="shell-main">
        <TopBar user={user} view={view} onLogout={onLogout} onPalette={() => setPalette(true)} onSources={() => setSources(true)}
          theme={theme} onTheme={toggleTheme} scrolled={scrolled} onOpenLead={openLead} feed={feed} />
        <Workspace active={view === 'workspace'} onSources={() => setSources(true)} onPalette={() => setPalette(true)} />
        {Page && (
          <main className="page" key={view}>
            <Suspense fallback={<div className="page-in"><Skeleton rows={6} /></div>}>
              <Page />
            </Suspense>
          </main>
        )}
      </div>
      <nav className="tabbar" aria-label="主导航（手机）">
        {MOBILE_TABS.map((v) => (
          <button key={v} type="button" aria-current={view === v ? 'page' : undefined} onClick={() => navigate(v)}>
            <Icon name={VIEW_META[v].icon} size={20} /><span>{VIEW_META[v].short}</span>
          </button>
        ))}
        <button type="button" aria-expanded={more} aria-current={!MOBILE_TABS.includes(view) ? 'page' : undefined} onClick={() => setMore((m) => !m)}>
          <span className="ri"><Icon name="more" size={20} sw={3} />{(feed?.unread ?? 0) > 0 && <b className="rb">{feed!.unread}</b>}</span><span>更多</span>
        </button>
      </nav>
      {more && (
        <div className="more-wrap" onClick={() => setMore(false)}>
          <div className="more-sheet glass" role="menu" aria-label="更多页面" onClick={(e) => e.stopPropagation()}>
            <span className="grabber" aria-hidden="true" />
            <div className="more-grid">
              {VIEWS.filter((v) => !MOBILE_TABS.includes(v)).map((v) => (
                <button key={v} type="button" role="menuitem" aria-current={view === v ? 'page' : undefined} onClick={() => { setMore(false); navigate(v) }}>
                  <span className="ri"><Icon name={VIEW_META[v].icon} size={22} />{badge(v) > 0 && <b className="rb">{badge(v)}</b>}</span>{VIEW_META[v].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <SourcesDialog open={sources} onClose={() => setSources(false)} onOpenCenter={() => { setSources(false); navigate('sources') }} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} onOpenOrder={openLead} actions={actions} />
    </RadarContext.Provider>
  )
}
