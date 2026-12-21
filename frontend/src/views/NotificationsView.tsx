/** 7 · 通知中心：站内通知分页、未读过滤、单条已读，与顶部铃铛同步；本地临时提示单独列出 */
import { useState } from 'react'
import { num, setParams, useRoute } from '@/app/router'
import { DemoNote, Empty, Loaded, PageHead, Pager, Unavailable } from '@/components/biz/ui'
import { Seg } from '@/components/ui/Seg'
import { toast } from '@/components/ui/Island'
import { relTime } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'
import { business, businessMode, emitBiz, errText, fmtTime, useBiz, useBizChanged } from '@/lib/biz'

export default function NotificationsView() {
  const { params } = useRoute()
  const only = params.get('unread') === '1'
  const page = num(params, 'page') ?? 1
  const [list, reload] = useBiz((signal) => business.notifications.list({ read: only ? false : undefined, ordering: '-created_at', page }, signal), [only, page])
  useBizChanged(['notifications'], reload)
  const [busy, setBusy] = useState<number | null>(null)
  const desk = useRadar()
  const local = desk.notices.filter((n) => n.id.includes('-'))
  const deskSite = desk.notices.filter((n) => !n.id.includes('-'))

  async function mark(id: number, read: boolean) {
    if (only && page > 1 && list.state === 'ready' && list.data.results.length === 1) setParams({ page: page-1 })
    setBusy(id)
    try { await business.notifications.update(id, { read }); emitBiz('notifications') } catch (e) { toast(errText(e), true) } finally { setBusy(null) }
  }

  const localSection = (
    <section className="card glass">
      <div className="card-h"><h3>本地临时提示</h3><span>只在本次浏览器会话中存在，刷新后清空，不是站内记录</span></div>
      {local.length === 0 ? <div className="muted sm card-pad">暂无</div> : (
        <ul className="nlist">{local.map((n) => <li key={n.id} className={n.read ? 'read' : ''}><i className={'lv ' + n.level} /><div className="grow">{n.text}<small>{relTime(n.at)}</small></div></li>)}</ul>
      )}
      {local.some((n) => !n.read) && <div className="row-gap card-pad"><button className="btn sm" type="button" onClick={desk.markAllRead}>全部标为已读</button></div>}
    </section>
  )

  if (businessMode === 'unavailable') return (
    <div className="page-in">
      <PageHead eyebrow="Notifications" title="通知中心" sub="站内通知与本地临时提示。" />
      <Unavailable what="完整通知中心">
        <p>当前仅能显示工作台接口返回的最近 {deskSite.length} 条站内通知（最多 50 条，不支持分页）。</p>
        <ul className="nlist">{deskSite.map((n) => <li key={n.id} className={n.read ? 'read' : ''}><i className={'lv ' + n.level} /><div className="grow">{n.text}<small>{relTime(n.at)}</small></div></li>)}</ul>
      </Unavailable>
      {localSection}
    </div>
  )

  return (
    <div className="page-in">
      <PageHead eyebrow="Notifications" title="通知中心" sub="站内通知由服务端记录，已读状态与顶部铃铛同步。" />
      <DemoNote />
      <section className="card glass">
        <div className="card-h">
          <h3>站内通知</h3>
          {businessMode === 'live' && <button type="button" className="btn sm" disabled={busy!==null}
            onClick={async () => {
              if (!confirm('将所有页面的站内通知标为已读？')) return
              setBusy(-1)
              try {
                const {updated} = await business.notifications.readAll()
                setParams({page:null})
                emitBiz('notifications')
                toast('已更新 '+updated+' 条通知')
              } catch(e) { toast(errText(e),true) } finally { setBusy(null) }
            }}>全部已读</button>}
          <Seg<string> label="筛选" value={only ? '1' : ''} onChange={(v) => setParams({ unread: v || null, page: null })} options={[{ value: '', label: '全部' }, { value: '1', label: '只看未读' }]} />
        </div>
        <Loaded load={list} onRetry={reload} what="通知" rows={4}>
          {(d) => d.results.length === 0 ? <Empty title={only ? '没有未读通知' : '暂无通知'} /> : (
            <>
              <ul className="nlist">
                {d.results.map((n) => (
                  <li key={n.id} className={n.read ? 'read' : ''}>
                    <i className={'lv ' + (n.read ? '' : 'info')} />
                    <div className="grow">{n.body}<small>{fmtTime(n.created_at, true)}</small></div>
                    {n.read
                      ? <button className="btn sm plain" type="button" disabled={busy === n.id} onClick={() => mark(n.id, false)}>标为未读</button>
                      : <button className="btn sm" type="button" disabled={busy === n.id} onClick={() => mark(n.id, true)}>标为已读</button>}
                  </li>
                ))}
              </ul>
              <Pager count={d.count} page={page} hasNext={!!d.next} onPage={(p) => setParams({ page: p })} />
            </>
          )}
        </Loaded>
      </section>
      {localSection}
    </div>
  )
}
