import { env } from '@/config/env'
import { fmtStamp, relTime } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'
import { navigate, VIEW_META, type View } from '@/app/router'
import type { SiteNoticeFeed } from '@/app/notices'
import { Icon, Logo } from '@/components/ui/Icon'
import { Popover } from '@/components/ui/Popover'
import { toast } from '@/components/ui/Island'
import { errText, fmtTime } from '@/lib/biz'
import type { AuthUser } from '@/types/models'

const RT_LABEL = { idle: '未连接', connecting: '连接中', open: '实时', reconnecting: '重连中', closed: '离线' } as const

export function TopBar({ user, view, onLogout, onPalette, onSources, theme, onTheme, scrolled, onOpenLead, feed }: {
  user: AuthUser; view: View; onLogout: () => void; onPalette: () => void; onSources: () => void
  theme: string; onTheme: () => void; scrolled: boolean; onOpenLead: (id: number) => void; feed: SiteNoticeFeed | null
}) {
  const s = useRadar()
  const compact = typeof matchMedia !== 'undefined' && matchMedia('(max-width:760px)').matches
  // 本地临时提示：浏览器内生成，ID 为 UUID；站内记录：服务端数字/字符串 ID
  const local = s.notices.filter((n) => n.id.includes('-'))
  const deskSite = s.notices.filter((n) => !n.id.includes('-'))
  const localUnread = local.filter((n) => !n.read).length
  const siteUnread = feed ? feed.unread : deskSite.filter((n) => !n.read).length
  const unread = localUnread + siteUnread
  const errs = s.summary?.errors.length ?? 0
  const desk = view === 'workspace'
  return (
    <header className={'top' + (scrolled ? ' scrolled' : '')}>
      <div className="brand">
        <span className="logo"><Logo /></span>
        <span className="bname">商机雷达</span><span className="sub">{desk ? '接单工作台' : VIEW_META[view].label}</span>
        {env.isMock && <span className="mockbadge" title="当前使用演示数据">MOCK</span>}
      </div>
      <div className="spacer" />
      <button className="cmdk" type="button" onClick={onPalette} aria-label="快速搜索">
        <Icon name="search" size={14} sw={1.7} /><span>搜索订单、页面或操作</span><kbd>⌘K</kbd>
      </button>
      <span className="livepill" title={`实时通道：${RT_LABEL[s.rt]}`}>
        <i className={'live' + (s.rt === 'open' ? '' : s.rt === 'reconnecting' || s.rt === 'connecting' ? ' re' : ' off')} />
        <span>{RT_LABEL[s.rt]}</span>
      </span>
      {desk && (
        <select className="field num" id="batch" aria-label="已发布批次" value={s.batchId ?? ''} onChange={(e) => s.switchBatch(Number(e.target.value))} disabled={!s.batches.length}>
          {!s.batches.length && <option value="">暂无已发布批次</option>}
          {s.batches.map((b) => <option key={b.id} value={b.id} title={b.stamp}>{fmtStamp(b.stamp, compact)}</option>)}
        </select>
      )}
      {desk && (
        <button className="btn" id="srcBtn" type="button" onClick={onSources} aria-haspopup="dialog">
          <Icon name="list" /><span className="lbl">采集记录</span>{errs > 0 && <span className="badge bad">{errs}</span>}
        </button>
      )}
      <Popover trigger={({ toggle }) => (
        <button className="btn icon plain bell" type="button" aria-label={`通知${unread ? `，${unread} 条未读` : ''}`} onClick={() => { toggle(); feed?.reload() }}>
          <Icon name="bell" />{unread > 0 && <span className="dotn">{unread > 99 ? '99+' : unread}</span>}
        </button>
      )}>
        {(close) => (
          <div className="notices">
            <div className="mh nh"><span>站内通知{siteUnread ? ` · ${siteUnread} 未读` : ''}</span>
              <button className="btn sm plain" type="button" onClick={() => { close(); navigate('notifications') }}>通知中心</button></div>
            {feed ? (
              <>
                {feed.error && <div className="nt error" style={{ cursor: 'default' }}><i /><div>{feed.error}<small><button className="linkbtn" type="button" onClick={feed.reload}>重试</button></small></div></div>}
                {!feed.error && feed.items.length === 0 && <div className="nt read" style={{ cursor: 'default' }}><div>没有未读的站内通知</div></div>}
                {feed.items.map((n) => (
                  <div key={n.id} className="nt info">
                    <i /><div className="grow">{n.body}<small>{fmtTime(n.created_at)}</small></div>
                    <button className="btn sm plain" type="button" onClick={async () => { try { await feed.markRead(n.id) } catch (e) { toast(errText(e), true) } }}>已读</button>
                  </div>
                ))}
              </>
            ) : (
              <>
                {deskSite.length === 0 && <div className="nt read" style={{ cursor: 'default' }}><div>暂无站内通知</div></div>}
                {deskSite.slice(0, 8).map((n) => (
                  <div key={n.id} className={`nt ${n.level}${n.read ? ' read' : ''}`} onClick={() => { if (n.leadId) onOpenLead(n.leadId); close() }}>
                    <i /><div>{n.text}<small>{relTime(n.at)}</small></div>
                  </div>
                ))}
              </>
            )}
            <hr />
            <div className="mh nh"><span>本地临时提示 · 仅本次会话</span>
              <button className="btn sm plain" type="button" onClick={s.markAllRead} disabled={!localUnread}>全部已读</button></div>
            {local.length === 0 && <div className="nt read" style={{ cursor: 'default' }}><div>实时事件产生的临时提示会出现在这里</div></div>}
            {local.slice(0, 8).map((n) => (
              <div key={n.id} className={`nt ${n.level}${n.read ? ' read' : ''}`} onClick={() => { if (n.leadId) onOpenLead(n.leadId); close() }}>
                <i /><div>{n.text}<small>{relTime(n.at)}</small></div>
              </div>
            ))}
          </div>
        )}
      </Popover>
      <button className="btn icon plain theme-btn" type="button" onClick={onTheme} aria-label="切换深浅色" title="切换深浅色">
        <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
      </button>
      <Popover trigger={({ toggle }) => (
        <button className="avatar" type="button" onClick={toggle} aria-label="账户菜单">{user.displayName.slice(0, 1).toUpperCase()}</button>
      )}>
        {(close) => (
          <>
            <div className="mh">{user.displayName}</div>
            <div className="mi" style={{ cursor: 'default' }}><span className="grow">工作台数据：{env.isMock ? '浏览器内演示' : env.apiBaseUrl}</span></div>
            <div className="mi" style={{ cursor: 'default' }}><span className="grow">实时通道：{RT_LABEL[s.rt]}</span></div>
            <button className="mi" type="button" onClick={() => { close(); onTheme() }}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /><span className="grow">切换{theme === 'dark' ? '浅色' : '深色'}模式</span></button>
            <button className="mi" type="button" onClick={() => { close(); navigate('settings') }}><Icon name="gear" /><span className="grow">策略设置</span></button>
            <hr />
            <button className="mi" type="button" onClick={() => { close(); onLogout() }}><Icon name="logout" /><span className="grow">退出登录</span></button>
          </>
        )}
      </Popover>
    </header>
  )
}
