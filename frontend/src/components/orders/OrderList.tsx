import { useCallback, useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/hooks/useCountUp'
import { useRadar } from '@/hooks/useRadarStore'
import type { SortKey } from '@/types/models'
import { OrderRow } from './OrderRow'

const SPRING = 'cubic-bezier(.32,.72,0,1)'

/** 订单列表：FLIP 重排动画 + 滑动选中高亮 + 骨架屏 / 空 / 错误态 */
export function OrderList({ onOpen }: { onOpen: (id: number) => void }) {
  const s = useRadar()
  const rows = s.page?.results ?? []
  const els = useRef(new Map<number, HTMLDivElement>())
  const prev = useRef(new Map<number, number>())
  const hl = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  const refFor = useCallback((id: number) => (el: HTMLDivElement | null) => { if (el) els.current.set(id, el); else els.current.delete(id) }, [])

  useLayoutEffect(() => {
    const next = new Map<number, number>()
    rows.forEach((r, i) => {
      const el = els.current.get(r.id)
      if (!el) return
      const top = el.offsetTop
      next.set(r.id, top)
      if (prefersReducedMotion || !el.animate) return
      const was = prev.current.get(r.id)
      if (was == null) {
        el.animate([{ opacity: 0, transform: 'translateY(14px) scale(.985)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
          { duration: 650, delay: Math.min(i, 10) * 35, easing: SPRING, fill: 'both' })
      } else if (Math.abs(was - top) > 1) {
        el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 600, easing: SPRING })
      }
    })
    prev.current = next
    first.current = false
  }, [rows])

  useLayoutEffect(() => {
    const el = s.activeId != null ? els.current.get(s.activeId) : undefined
    const h = hl.current
    if (!h) return
    if (!el) { h.style.opacity = '0'; return }
    h.style.transform = `translateY(${el.offsetTop}px)`
    h.style.height = `${el.offsetHeight}px`
    h.style.opacity = '1'
  })

  const sortBtn = (key: SortKey, label: string, right = false) => (
    <button type="button" className={right ? 'r' : undefined} aria-pressed={(s.query.sort || 'score') === key} onClick={() => s.setQuery({ sort: key })}>{label}</button>
  )
  const allChecked = rows.length > 0 && rows.every((r) => s.selected.has(r.id))
  const someChecked = rows.some((r) => s.selected.has(r.id))
  const any = s.query.q || s.query.market || s.query.site || s.query.status || s.query.low || s.query.fast

  return (
    <>
      <div className="trow thead" role="presentation" style={{ position: 'relative' }}>
        <span className="c-check"><input type="checkbox" className="cb" aria-label="全选本页" checked={allChecked}
          ref={(el) => { if (el) el.indeterminate = !allChecked && someChecked }} onChange={(e) => s.selectAllOnPage(e.target.checked)} /></span>
        {sortBtn('score', '优先分')}
        <span>项目 / 来源</span>
        {sortBtn('bids', '投标', true)}
        {sortBtn('rate', '预计时薪', true)}
        {sortBtn('hours', '报价 · 工时', true)}
        <span className="c-pay">回款信号</span>
        <span>状态</span>
        <div className={'loading-bar' + (s.loading && s.page ? ' on' : '')} style={{ top: 'auto', bottom: -1 }} />
      </div>
      <div className="tbody" role="listbox" aria-label="订单" aria-busy={s.loading}>
        <div className="hl" ref={hl} aria-hidden="true" />
        {!s.page && s.loading && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" />)}
        {s.error && !rows.length && (
          <div className="err-state"><b>加载失败</b>{s.error}<div style={{ marginTop: 12 }}><button className="btn sm" type="button" onClick={s.refresh}>重试</button></div></div>
        )}
        {s.page && !rows.length && !s.error && (
          <div className="empty">
            <div className="orb" />
            <h4>{s.summary?.total ? '没有符合条件的订单' : '这一批以 0 单发布'}</h4>
            <div>{s.summary?.total ? '试试放宽筛选条件。' : s.summary?.errors.length ? '有平台读取异常，可在采集记录中查看。' : '审核时没有选中任何候选。可以到采集中心发起新的采集。'}</div>
            {any && <div style={{ marginTop: 14 }}><button className="btn sm" type="button" onClick={s.clearFilters}>清除全部筛选</button></div>}
          </div>
        )}
        {rows.map((x) => (
          <OrderRow key={x.id} x={x} active={x.id === s.activeId} checked={s.selected.has(x.id)} flash={s.flash.has(x.id)}
            onOpen={onOpen} onCheck={s.toggleSelect} rowRef={refFor(x.id)} />
        ))}
      </div>
    </>
  )
}
