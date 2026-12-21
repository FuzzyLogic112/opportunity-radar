import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/Island'
import { Tabs } from '@/components/ui/Seg'
import { isLatin, market } from '@/domain/format'
import { prefersReducedMotion } from '@/hooks/useCountUp'
import { useRadar } from '@/hooks/useRadarStore'
import { api } from '@/services'
import { navigate } from '@/app/router'
import { businessMode } from '@/services/business'
import { FollowUpTab } from './FollowUpTab'
import { Overview, ScoreRing } from './Overview'
import { QuoteTab } from './QuoteTab'

type Tab = 'overview' | 'quote' | 'follow'

export function Inspector({ open, onClose, onMove }: { open: boolean; onClose: () => void; onMove: (d: 1 | -1) => void }) {
  const s = useRadar()
  const x = s.activeOrder
  const [tab, setTab] = useState<Tab>('overview')
  const body = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const prevId = useRef<number | null>(null)
  const rows = s.page?.results ?? []
  const idx = rows.findIndex((r) => r.id === s.activeId)

  // 切换订单时的方向性模糊滑入
  useLayoutEffect(() => {
    if (!x) return
    const prev = prevId.current
    prevId.current = x.id
    if (prev == null || prev === x.id || prefersReducedMotion) return
    const i0 = rows.findIndex((r) => r.id === prev)
    const dir = idx >= i0 ? 1 : -1
    body.current?.animate([{ opacity: 0, transform: `translateY(${dir * 14}px)`, filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 520, easing: 'cubic-bezier(.32,.72,0,1)' })
    panel.current?.scrollTo({ top: 0 })
  }, [x?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // 键盘：C 复制、Ctrl/⌘+S 保存
  useEffect(() => {
    const copy = async () => {
      if (!x) return
      const btn = document.querySelector<HTMLButtonElement>('[data-copy]')
      if (btn) { btn.click(); return }
      try { await navigator.clipboard.writeText(x.message); toast('话术已复制'); void api.orders.logEvent(x.id, 'copy', '复制报价话术') } catch { toast('请切到「报价」手动复制', true) }
    }
    const save = () => { if (tab !== 'follow') { setTab('follow'); setTimeout(() => window.dispatchEvent(new Event('radar:save')), 50) } }
    window.addEventListener('radar:copy', copy)
    window.addEventListener('radar:save-request', save)
    return () => { window.removeEventListener('radar:copy', copy); window.removeEventListener('radar:save-request', save) }
  }, [x, tab])

  // 手机底部弹层：按住顶部下拉关闭
  useEffect(() => {
    const h = head.current, p = panel.current
    if (!h || !p) return
    let y0: number | null = null, dy = 0
    const down = (e: PointerEvent) => {
      if (!matchMedia('(max-width:760px)').matches || (e.target as HTMLElement).closest('button,a')) return
      y0 = e.clientY; dy = 0; p.style.transition = 'none'; h.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); p.style.transform = `translateY(${dy}px)` }
    const up = () => { if (y0 == null) return; y0 = null; p.style.transition = ''; p.style.transform = ''; if (dy > 110) onClose() }
    h.addEventListener('pointerdown', down); h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up)
    return () => { h.removeEventListener('pointerdown', down); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up) }
  }, [onClose])

  return (
    <aside ref={panel} className="inspector ins glass" aria-label="订单详情" data-open={open}>
      <div className="ins-head" ref={head}>
        <span className="grabber" aria-hidden="true" />
        <button className="btn sm plain back" type="button" onClick={onClose} aria-label="返回列表"><Icon name="left" sw={1.7} />返回</button>
        <span className="pos num">{idx >= 0 ? `第 ${(s.query.page! - 1) * (s.page?.pageSize ?? 20) + idx + 1} / ${s.page?.count ?? 0} 单` : x ? '不在当前页' : ''}</span>
        <button className="btn icon sm plain" type="button" aria-label="上一单" title="上一单 (K)" disabled={idx <= 0} onClick={() => onMove(-1)}><Icon name="up" sw={1.7} /></button>
        <button className="btn icon sm plain" type="button" aria-label="下一单" title="下一单 (J)" disabled={idx < 0 || idx >= rows.length - 1} onClick={() => onMove(1)}><Icon name="down" sw={1.7} /></button>
        {x && <button className="btn sm" type="button" title="在全部订单中查看客户、合同额与收支" onClick={() => navigate('orders', businessMode === 'demo' ? { from: 'desk' } : { id: x.id })}>全部订单<Icon name="right" /></button>}
        {x && <a className="btn sm" href={x.url} target="_blank" rel="noopener noreferrer">原始订单<Icon name="ext" /></a>}
      </div>
      {!x && <div className="ins-empty">{s.loading ? '加载中…' : <>当前没有选中的订单。<br />在左侧列表或雷达中选择一单。</>}</div>}
      {x && (
        <div className="ins-body" ref={body}>
          <div className="ins-top">
            <div>
              <div className="ins-meta">
                <span className="badge">{x.site}</span>
                <span className="badge plain">{market(x)} · {x.currency}</span>
                {x.open ? <span className="badge good"><i />采集时可投</span> : <span className="badge warn"><i />可投状态待确认</span>}
                {x.repeat && <span className="badge accent">回头客信号</span>}
                <span className="badge st" data-s={x.status}><i />{x.status}</span>
                <span className="when">{x.when}</span>
              </div>
              <h2>{x.name}</h2>
              {x.title && x.title !== x.name && <div className="orig" lang={isLatin(x.title) ? 'en' : 'zh'}>原标题：{x.title}</div>}
            </div>
            <ScoreRing x={x} />
          </div>
          <div style={{ marginTop: 16 }}>
            <Tabs<Tab> value={tab} onChange={setTab} options={[{ value: 'overview', label: '概览' }, { value: 'quote', label: '报价' }, { value: 'follow', label: '跟进' }]} />
          </div>
          {tab === 'overview' && <Overview x={x} />}
          {tab === 'quote' && <QuoteTab x={x} onSaved={() => undefined} />}
          {tab === 'follow' && <FollowUpTab key={x.id} x={x} />}
        </div>
      )}
    </aside>
  )
}
