import { useCallback, useEffect, useState } from 'react'
import { env } from '@/config/env'
import { api } from '@/services'
import { tokenStore } from '@/services/auth/tokenStore'
import { setAuthHandlers } from '@/services/http/client'
import type { AuthSession, Credentials } from '@/types/models'

const MOCK_OUT_KEY = 'radar.mock.loggedOut'

function initialSession(): AuthSession | null {
  const existing = tokenStore.get()
  if (existing) return existing
  if (env.isMock) {
    let loggedOut = false
    try { loggedOut = sessionStorage.getItem(MOCK_OUT_KEY) === '1' } catch { /* ignore */ }
    if (!loggedOut) {
      const demo: AuthSession = {
        user: { id: 1, username: 'demo', displayName: '演示访客' },
        access: 'mock.demo-session',
        refresh: 'mock.demo-refresh',
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }
      tokenStore.set(demo)
      return demo
    }
  }
  return null
}

export function useAuth() {
  const [session, setSession] = useState<AuthSession | null>(initialSession)
  useEffect(() => tokenStore.subscribe(setSession), [])
  useEffect(() => {
    setAuthHandlers({
      refresh: async () => {
        const s = tokenStore.get()
        if (!s) return false
        const n = await api.auth.refresh(s)
        tokenStore.set(n)
        return !!n
      },
      unauthorized: () => tokenStore.set(null),
    })
  }, [])
  const login = useCallback(async (c: Credentials) => {
    try { sessionStorage.removeItem(MOCK_OUT_KEY) } catch { /* ignore */ }
    const s = await api.auth.login(c)
    tokenStore.set(s)
    return s
  }, [])
  const logout = useCallback(async () => {
    if (env.isMock) {
      try { sessionStorage.setItem(MOCK_OUT_KEY, '1') } catch { /* ignore */ }
    }
    await api.auth.logout()
    tokenStore.set(null)
  }, [])
  return { session, login, logout }
}
