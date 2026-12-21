import { forwardRef, useEffect, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Popover } from '@/components/ui/Popover'
import { Seg } from '@/components/ui/Seg'
import { useRadar } from '@/hooks/useRadarStore'
import { LEAD_STATES, SORT_OPTIONS, type LeadStatus, type Market, type SortKey } from '@/types/models'

export const Toolbar = forwardRef<HTMLInputElement>(function Toolbar(_, ref) {
  const s = useRadar()
  const q = s.query
  const [text, setText] = useState(q.q || '')
  useEffect(() => { setText(q.q || '') }, [q.q])
  useEffect(() => {
    const t = setTimeout(() => { if (text !== (q.q || '')) s.setQuery({ q: text }) }, 220)
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  const sites = [...new Set((s.summary?.points ?? []).map((p) => p.site))]
  const any = q.q || q.market || q.site || q.status || q.low || q.fast
  const [viewName, setViewName] = useState('')
  return (
    <div className="toolbar" role="search">
      <div className="search">
        <Icon name="search" size={14} sw={1.7} />
        <input ref={ref} className="field" type="search" placeholder="搜索项目、平台、需求或备注" aria-label="搜索" autoComplete="off"
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && text) { e.stopPropagation(); setText('') } }} />
        <kbd>/</kbd>
      </div>
      <Seg<Market | ''> label="市场" value={(q.market || '') as Market | ''} onChange={(v) => s.setQuery({ market: v })}
        options={[{ value: '', label: '全部' }, { value: '国内', label: '国内' }, { value: '海外', label: '海外' }]} />
      <select className="field" aria-label="平台" value={q.site || ''} onChange={(e) => s.setQuery({ site: e.target.value })}>
        <option value="">全部平台</option>{sites.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <select className="field" aria-label="跟进状态" value={q.status || ''} onChange={(e) => s.setQuery({ status: e.target.value as LeadStatus | '' })}>
        <option value="">全部状态</option>{LEAD_STATES.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <span className="sep" />
      <button type="button" className="chip" aria-pressed={!!q.low} onClick={() => s.setQuery({ low: !q.low })}><span className="sw" aria-hidden="true" />≤ 10 人投标</button>
      <button type="button" className="chip" aria-pressed={!!q.fast} onClick={() => s.setQuery({ fast: !q.fast })}><span className="sw" aria-hidden="true" />有快款依据</button>
      <span className="sep" />
      <select className="field" aria-label="排序" value={q.sort || 'score'} onChange={(e) => s.setQuery({ sort: e.target.value as SortKey })}>
        {SORT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
      <Popover align="right" trigger={({ toggle }) => (
        <button type="button" className="btn sm" onClick={toggle} aria-haspopup="menu"><Icon name="bookmark" />视图</button>
      )}>
        {(close) => (
          <>
            <div className="mh">保存的视图</div>
            {s.views.length === 0 && <div className="mi" style={{ cursor: 'default', color: 'var(--faint)' }}>还没有保存的视图</div>}
            {s.views.map((v) => (
              <div key={v.id} className="mi" role="menuitem" tabIndex={0} onClick={() => { s.applyView(v); close() }} onKeyDown={(e) => { if (e.key === 'Enter') { s.applyView(v); close() } }}>
                <span className="grow">{v.name}</span>
                <span className="x" role="button" aria-label={`删除视图 ${v.name}`} onClick={(e) => { e.stopPropagation(); void s.deleteView(v.id) }}><Icon name="close" size={12} /></span>
              </div>
            ))}
            <hr />
            <form className="row" onSubmit={(e) => { e.preventDefault(); if (viewName.trim()) { void s.createView(viewName); setViewName(''); close() } }}>
              <input className="field" placeholder="把当前筛选存为…" value={viewName} onChange={(e) => setViewName(e.target.value)} aria-label="视图名称" maxLength={30} />
              <button className="btn sm primary" type="submit" disabled={!viewName.trim()}>保存</button>
            </form>
          </>
        )}
      </Popover>
      {any && <button type="button" className="btn sm plain" onClick={s.clearFilters}>清除筛选</button>}
      <span className="count" aria-live="polite"><b className="num">{s.page?.count ?? '–'}</b> / {s.summary?.total ?? '–'} 单</span>
    </div>
  )
})
