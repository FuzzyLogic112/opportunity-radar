import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { fmt, scoreColor } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'

interface Item { key: string; group: '订单' | '视图' | '操作'; title: string; sub?: string; badge?: number; run: () => void }

export function CommandPalette({ open, onClose, onOpenOrder, actions }: { open: boolean; onClose: () => void; onOpenOrder: (id: number) => void; actions: { title: string; run: () => void }[] }) {
  const s = useRadar()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) { setQ(''); setSel(0) } }, [open])
  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase()
    const pts = [...(s.summary?.points ?? [])].sort((a, b) => b.score - a.score)
      .filter((p) => !t || [p.name, p.site, p.status].join(' ').toLowerCase().includes(t)).slice(0, 8)
    return [
      ...pts.map((p) => ({ key: `o${p.id}`, group: '订单' as const, title: p.name, sub: `${p.site} · ${p.bids == null ? '投标未知' : `${p.bids} 人投标`} · ¥${fmt(p.rate)}/时 · ${p.status}`, badge: p.score, run: () => onOpenOrder(p.id) })),
      ...s.views.filter((v) => !t || v.name.toLowerCase().includes(t)).map((v) => ({ key: `v${v.id}`, group: '视图' as const, title: v.name, run: () => s.applyView(v) })),
      ...actions.filter((a) => !t || a.title.toLowerCase().includes(t)).map((a, i) => ({ key: `a${i}`, group: '操作' as const, title: a.title, run: a.run })),
    ]
  }, [q, s.summary, s.views, actions, onOpenOrder, s])
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [sel])
  const run = (i: number) => { const it = items[i]; if (!it) return; onClose(); setTimeout(it.run, 30) }
  let lastGroup = ''
  return (
    <Dialog open={open} onClose={onClose} label="快速搜索" className="palette-dlg">
      <div className="pal-in">
        <Icon name="search" size={18} sw={1.7} />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0) }} placeholder="搜索订单、视图，或输入操作…" aria-label="搜索订单或操作"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(items.length - 1, v + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(0, v - 1)) }
            else if (e.key === 'Enter') { e.preventDefault(); run(sel) }
          }} />
        <kbd>Esc</kbd>
      </div>
      <div className="pal-list" ref={list} role="listbox">
        {items.length === 0 && <div className="empty" style={{ padding: 30 }}>没有匹配结果</div>}
        {items.map((it, i) => {
          const head = it.group !== lastGroup ? <div className="pal-g" key={`g${it.group}`}>{it.group}</div> : null
          lastGroup = it.group
          return [head, (
            <button key={it.key} type="button" className="pal-i" role="option" aria-selected={i === sel} onMouseMove={() => setSel(i)} onClick={() => run(i)}>
              <span className="ps num" style={it.badge != null ? { color: scoreColor(it.badge) } : undefined}>{it.badge ?? (it.group === '视图' ? '★' : '⌘')}</span>
              <span className="pt"><b>{it.title}</b>{it.sub && <small>{it.sub}</small>}</span>
            </button>
          )]
        })}
      </div>
      <div className="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></div>
    </Dialog>
  )
}
