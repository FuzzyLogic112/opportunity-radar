import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { fmtStamp } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'

export function SourcesDialog({ open, onClose, onOpenCenter }: { open: boolean; onClose: () => void; onOpenCenter?: () => void }) {
  const s = useRadar()
  const m = s.summary
  return (
    <Dialog open={open} onClose={onClose} label="平台与采集记录">
      <div className="dlg-h"><h2>平台与采集记录</h2><button className="btn icon sm plain" type="button" onClick={onClose} aria-label="关闭"><Icon name="close" sw={1.7} /></button></div>
      <div className="dlg-b">
        {onOpenCenter && <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}><button className="btn sm" type="button" onClick={onOpenCenter}>打开采集中心<Icon name="right" /></button></div>}
        <p>候选需经详情复核和报价审核才进入工作台。入口可读不代表允许投标。采集时间 <span className="num">{m ? fmtStamp(m.stamp) : '—'}</span>。</p>
        <table className="src">
          <thead><tr><th>平台</th><th className="r">候选</th><th className="r">入选</th><th>状态</th><th /></tr></thead>
          <tbody>
            {(m?.sources ?? []).map((x, i) => {
              const busy = x.task === 'queued' || x.task === 'running'
              return (
                <tr key={x.site} style={{ animationDelay: `${i * 40}ms` }}>
                  <td>{x.site}</td><td className="r num">{x.candidates}</td><td className="r num">{m?.points.filter((p) => p.site === x.site).length ?? x.selected}</td>
                  <td><span className={'badge ' + (busy ? 'warn' : x.ok ? 'good' : 'bad')}><i />{x.status}</span></td>
                  <td className="r">
                    <button className="btn sm" type="button" disabled={busy} onClick={() => s.retrySource(x.site)} title="提交重新采集任务">
                      <Icon name="refresh" style={busy ? { animation: 'spin .9s linear infinite' } : undefined} />{busy ? '采集中' : '重新采集'}
                    </button>
                  </td>
                </tr>
              )
            })}
            {!m?.sources.length && <tr><td colSpan={5} style={{ color: 'var(--muted)' }}>本批次没有采集记录</td></tr>}
          </tbody>
        </table>
      </div>
    </Dialog>
  )
}
