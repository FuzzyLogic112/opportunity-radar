import { useAuth } from '@/hooks/useAuth'
import { LoginPage } from '@/components/layout/LoginPage'
import { Shell } from '@/app/Shell'
import { Island } from '@/components/ui/Island'

export function App() {
  const { session, login, logout } = useAuth()
  return (
    <>
      {session ? <Shell user={session.user} onLogout={logout} /> : <LoginPage onLogin={login} />}
      <Island />
    </>
  )
}
