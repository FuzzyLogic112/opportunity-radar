/** 业务页面共用的界面零件：页头、待接入、加载、空白、错误重试、分页、表单字段、开关、抽屉、确认框 */
import { useEffect, useRef, type ReactNode } from 'react'
import { navigate } from '@/app/router'
import { Icon } from '@/components/ui/Icon'
import { DEMO, money, PAGE_SIZE, type Load } from '@/lib/biz'

export function PageHead({ title, sub, actions, eyebrow }: { title: string; sub?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="pg-head rise">
      <div className="pg-title">
        {eyebrow && <div className="eyebrow"><span>{eyebrow}</span></div>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="pg-actions">{actions}</div>}
    </header>
  )
}

/** 正式环境尚未接入业务接口：清楚说明，不发请求、不读模拟数据 */
export function Unavailable({ what, children }: { what: string; children?: ReactNode }) {
  return (
    <div className="unavail glass rise" role="status">
      <div className="ua-ic"><Icon name="link" size={22} /></div>
      <div>
        <h3>{what}待接入</h3>
        <p>业务接口需要后端提供“工作台登录态访问 /api/v3/”的同源通道，当前构建未接入，因此这里不读取数据、不提交任何修改，也不会改用演示数据。今日工作台的已接通功能不受影响。</p>
        {children}
        <div className="row-gap"><button className="btn sm" type="button" onClick={() => navigate('workspace')}>回到今日工作台</button></div>
      </div>
    </div>
  )
}

export function DemoNote({ children }: { children?: ReactNode }) {
  if (!DEMO) return null
  return <div className="demo-note"><span className="mockbadge">演示</span>{children ?? '当前为浏览器内纯前端 Mock 演示模式（全量虚构数据，无外网请求），交互修改仅保存在本次页面内存中，刷新即重置。'}</div>
}

export function ErrorBox({ error, onRetry, compact }: { error: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={'errbox' + (compact ? ' compact' : '')} role="alert">
      <Icon name="alert" size={16} />
      <div className="grow">{error}</div>
      {onRetry && <button className="btn sm" type="button" onClick={onRetry}><Icon name="refresh" />重试</button>}
    </div>
  )
}

export function Skeleton({ rows = 5, h = 52 }: { rows?: number; h?: number }) {
  return <div aria-busy="true" aria-label="加载中">{Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: h }} />)}</div>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty small">
      <div className="orb" />
      <h4>{title}</h4>
      {children && <div>{children}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

/** 统一渲染加载 / 错误 / 待接入；ready 时交给 children */
export function Loaded<T>({ load, onRetry, what, rows, children }: { load: Load<T>; onRetry: () => void; what: string; rows?: number; children: (data: T, refreshing: boolean) => ReactNode }) {
  if (load.state === 'unavailable') return <Unavailable what={what} />
  if (load.state === 'error' && !load.data) return <ErrorBox error={load.error} onRetry={onRetry} />
  if (load.state === 'loading' && !load.data) return <Skeleton rows={rows} />
  const data = load.data as T
  return (
    <>
      {load.state === 'error' && <ErrorBox error={`刷新失败，当前显示的是上次结果。${load.error}`} onRetry={onRetry} compact />}
      {children(data, load.state === 'loading')}
    </>
  )
}

/** DRF 分页：count / next / previous，每页 30 条 */
export function Pager({ count, page, onPage, hasNext }: { count: number; page: number; onPage: (p: number) => void; hasNext?: boolean }) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  if (count <= PAGE_SIZE && page === 1) return <div className="pager"><span className="info num">共 {count} 条</span></div>
  return (
    <nav className="pager" aria-label="分页">
      <span className="info num">第 {page} / {pages} 页 · 共 {count} 条</span>
      <button className="pg" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="上一页">‹</button>
      <span className="pg num" aria-current="page">{page}</span>
      <button className="pg" type="button" disabled={hasNext === false || page >= pages} onClick={() => onPage(page + 1)} aria-label="下一页">›</button>
    </nav>
  )
}

export function Field({ label, error, hint, children, wide }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <label className={'fld' + (error ? ' bad' : '') + (wide ? ' wide' : '')}>
      <span className="fl">{label}</span>
      {children}
      {error ? <span className="fe" role="alert">{error}</span> : hint ? <span className="fh">{hint}</span> : null}
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      <span className="sw" aria-hidden="true" />
    </button>
  )
}

export function Money({ v, sign, est }: { v: number | string | null | undefined; sign?: boolean; est?: boolean }) {
  const n = Number(v)
  return <span className={'money num' + (n < 0 ? ' neg' : '')} title={est ? '估算值' : undefined}>{money(v, { sign })}{est && <small className="est">估</small>}</span>
}

const drawerStack: object[] = []

/** 右侧详情抽屉（手机为底部全屏层）；可叠放，Esc 只关闭最上层 */
export function Drawer({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const token = {}
    drawerStack.push(token)
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && drawerStack[drawerStack.length - 1] === token && !document.querySelector('dialog[open]')) { e.stopPropagation(); onClose() } }
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('keydown', k); drawerStack.splice(drawerStack.indexOf(token), 1); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="drawer-wrap" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <aside className={'drawer glass' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : '详情'} tabIndex={-1} ref={ref}>
        <div className="drawer-h">
          <div className="grow">{title}</div>
          <button className="btn icon sm plain" type="button" onClick={onClose} aria-label="关闭"><Icon name="close" sw={1.7} /></button>
        </div>
        <div className="drawer-b">{children}</div>
        {footer && <div className="drawer-f">{footer}</div>}
      </aside>
    </div>
  )
}

/** 二次确认（写操作前），busy 时禁止重复提交 */
export function Confirm({ open, title, children, confirmText = '确认', danger, busy, disabled, onCancel, onConfirm }: {
  open: boolean; title: string; children: ReactNode; confirmText?: string; danger?: boolean; busy?: boolean; disabled?: boolean; onCancel: () => void; onConfirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); if (!busy) onCancel() }}>
      {open && (
        <>
          <div className="dlg-h"><h2>{title}</h2><button className="btn icon sm plain" type="button" disabled={busy} onClick={onCancel} aria-label="关闭"><Icon name="close" sw={1.7} /></button></div>
          <div className="dlg-b">
            {children}
            <div className="dlg-actions">
              <button className="btn" type="button" onClick={onCancel} disabled={busy}>取消</button>
              <button className={'btn ' + (danger ? 'danger' : 'primary')} type="button" onClick={onConfirm} disabled={busy || disabled}>{busy ? '提交中…' : confirmText}</button>
            </div>
          </div>
        </>
      )}
    </dialog>
  )
}

export function Stat({ label, value, hint, tone, onClick, est }: { label: string; value: ReactNode; hint?: ReactNode; tone?: string; onClick?: () => void; est?: boolean }) {
  const body = (
    <>
      <div className="k"><i />{label}{est && <span className="tag est-tag">估算</span>}</div>
      <div className="v num">{value}</div>
      {hint && <div className="h">{hint}</div>}
    </>
  )
  const style = { ['--kc' as string]: tone || 'var(--c1)' }
  return onClick
    ? <button type="button" className="kpi glass spot" style={style} onClick={onClick}>{body}</button>
    : <div className="kpi glass spot" style={style}>{body}</div>
}
