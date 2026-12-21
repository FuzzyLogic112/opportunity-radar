import { useState, type FormEvent } from 'react'
import { env } from '@/config/env'
import { Logo } from '@/components/ui/Icon'
import type { Credentials } from '@/types/models'

export function LoginPage({ onLogin }: { onLogin: (c: Credentials) => Promise<unknown> }) {
  const [username, setU] = useState(env.isMock ? 'demo' : 'owner')
  const [password, setP] = useState(env.isMock ? 'demo1234' : '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    try { await onLogin({ username, password }) } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <div className="login-card glass rise">
        <div className="logo"><Logo size={30} /></div>
        <h1>商机雷达</h1>
        <p>登录后查看今日优先跟进的订单</p>
        <form onSubmit={submit}>
          <input className="field" autoComplete="username" placeholder="账号" value={username} onChange={(e) => setU(e.target.value)} aria-label="账号" autoFocus />
          <input className="field" type="password" autoComplete="current-password" placeholder="密码" value={password} onChange={(e) => setP(e.target.value)} aria-label="密码" />
          <div className="err" role="alert">{err}</div>
          <button className="btn primary" disabled={busy} type="submit">{busy ? '登录中…' : '登录'}</button>
        </form>
        {env.isMock && <div className="hint">Mock 模式：任意账号，密码不少于 4 位</div>}
      </div>
    </div>
  )
}

