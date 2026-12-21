import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/app.css'
import '@/styles/extra.css'
import '@/styles/biz.css'
import { App } from './App'

try {
  const t = localStorage.getItem('radar-theme')
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
} catch { /* ignore */ }

import {httpAuth} from '@/services/http/httpServices'
import {tokenStore} from '@/services/auth/tokenStore'
async function start() {
  const password=new URLSearchParams(location.hash.slice(1)).get('launch')
  if(password) {
    history.replaceState(null,'',location.pathname+location.search)
    try {tokenStore.set(await httpAuth.login({username:'owner',password}))} catch {tokenStore.set(null)}
  }
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

}
void start()
