import { useCallback, useEffect, useState } from 'react'
import { api } from '@/services'
import { tokenStore } from '@/services/auth/tokenStore'
import { setAuthHandlers } from '@/services/http/client'
import type { AuthSession, Credentials } from '@/types/models'

export function useAuth() {
  const [session, setSession] = useState<AuthSession | null>(tokenStore.get())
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
  const login = useCallback(async (c: Credentials) => { const s = await api.auth.login(c); tokenStore.set(s); return s }, [])
  const logout = useCallback(async () => { await api.auth.logout(); tokenStore.set(null) }, [])
  return { session, login, logout }
}
