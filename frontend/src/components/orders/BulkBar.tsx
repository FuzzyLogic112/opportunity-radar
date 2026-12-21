import { useState } from 'react'
import { useRadar } from '@/hooks/useRadarStore'
import { LEAD_STATES, type LeadStatus } from '@/types/models'

export function BulkBar() {
  const s = useRadar()
  const [st, setSt] = useState<LeadStatus>('已收藏')
  const [busy, setBusy] = useState(false)
  if (!s.selected.size) return null
  return (
    <div className="bulk" role="region" aria-label="批量操作">
      <span>已选 <b className="num">{s.selected.size}</b> 单</span>
      <select className="field" value={st} onChange={(e) => setSt(e.target.value as LeadStatus)} aria-label="批量设置状态">
        {LEAD_STATES.map((x) => <option key={x} value={x}>设为「{x}」</option>)}
      </select>
      <button className="btn sm primary" type="button" disabled={busy} onClick={async () => { setBusy(true); await s.bulkUpdate(st); setBusy(false) }}>{busy ? '更新中…' : '应用'}</button>
      <button className="btn sm plain" type="button" onClick={() => s.setSelected(new Set())}>取消</button>
    </div>
  )
}
