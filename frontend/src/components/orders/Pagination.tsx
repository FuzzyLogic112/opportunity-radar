import { useRadar } from '@/hooks/useRadarStore'

export function Pagination() {
  const s = useRadar()
  const p = s.page
  if (!p || p.count === 0) return null
  const pages = Math.max(1, Math.ceil(p.count / p.pageSize))
  const go = (n: number) => { s.setQuery({ page: n }, true); document.querySelector('.listwrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const nums: (number | '…')[] = []
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - p.page) <= 1) nums.push(i)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }
  const from = (p.page - 1) * p.pageSize + 1, to = Math.min(p.count, p.page * p.pageSize)
  return (
    <nav className="pager" aria-label="分页">
      <span className="info num">第 {from}–{to} 条，共 {p.count} 条</span>
      <button className="pg" type="button" disabled={p.page <= 1} onClick={() => go(p.page - 1)} aria-label="上一页">‹</button>
      {nums.map((n, i) => n === '…'
        ? <span key={`e${i}`} className="pg" style={{ cursor: 'default' }}>…</span>
        : <button key={n} className="pg num" type="button" aria-current={n === p.page ? 'page' : undefined} onClick={() => go(n)}>{n}</button>)}
      <button className="pg" type="button" disabled={p.page >= pages} onClick={() => go(p.page + 1)} aria-label="下一页">›</button>
      <select className="field" aria-label="每页条数" value={p.pageSize} onChange={(e) => s.setQuery({ pageSize: Number(e.target.value) })}>
        {[10, 20, 50].map((n) => <option key={n} value={n}>{n} 条/页</option>)}
      </select>
    </nav>
  )
}
