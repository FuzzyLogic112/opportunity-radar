import { Radar } from '@/components/charts/Radar'
import { Icon } from '@/components/ui/Icon'
import { bidsLabel, fmt } from '@/domain/format'
import { useRadar } from '@/hooks/useRadarStore'

export function Hero({ visible, onOpen, onToggleInsights, insightsOpen }: { visible: Set<number> | null; onOpen: (id: number) => void; onToggleInsights: () => void; insightsOpen: boolean }) {
  const s = useRadar()
  const pts = s.summary?.points ?? []
  const top = [...pts].sort((a, b) => b.score - a.score)[0]
  return (
    <section className="hero glass spot rise" aria-label="今日概览">
      <div>
        <div className="eyebrow"><span>Opportunity Radar</span></div>
        <h1>优先跟进</h1>
        <p className="lead">按竞争、成交条件、回款、交付速度与预计时薪综合排序，越靠近雷达中心越值得先做。分数用于排序，不代表成交概率。</p>
        {top && (
          <button className="pick" type="button" onClick={() => onOpen(top.id)}>
            <span className="sc num">{top.score}</span>
            <span className="t"><small>本批首选</small><b>{top.name}</b>
              <span className="num">{top.site} · {top.bids == null ? '投标未知' : `${bidsLabel(top)} 人投标`} · ¥{fmt(top.rate)}/时</span></span>
            <Icon className="go" name="right" size={18} sw={1.7} />
          </button>
        )}
        <div className="hero-actions" style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <button className="btn sm" type="button" onClick={s.refresh} disabled={s.loading}><Icon name="refresh" style={s.loading ? { animation: 'spin .8s linear infinite' } : undefined} />刷新数据</button>
          <button className="btn sm" type="button" onClick={s.exportCsv}><Icon name="download" />导出 CSV</button>
          <button className="btn sm mobile-only" type="button" aria-expanded={insightsOpen} onClick={onToggleInsights}>数据概览</button>
        </div>
      </div>
      <Radar points={pts} activeId={s.activeId} visible={visible} onPick={onOpen} />
    </section>
  )
}
