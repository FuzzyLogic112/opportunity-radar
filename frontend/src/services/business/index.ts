import { env } from '@/config/env'
import { tokenStore } from '@/services/auth/tokenStore'
import { mockBusinessFetch } from '@/services/mock/mockBusinessFetch'
import { createRadar, RadarError } from './client'
import { createBusiness } from './operations'

export { RadarError }
export type { components, paths, operations } from './schema'
export type { Order as BusinessOrder, Snapshot } from './client'

export type BusinessMode = 'demo' | 'unavailable' | 'live'
export const businessMode: BusinessMode = env.isMock ? 'demo' : 'live'

const sessionFetch: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.origin)
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/v3/')) {
    throw new RadarError(400, '业务接口仅限同源 /api/v3/')
  }
  const access = tokenStore.access()
  if (!access) throw new RadarError(401, { detail: '请登录工作台' })
  const headers = new Headers(init?.headers)
  headers.set('Authorization', 'Bearer ' + access)
  const response = await fetch(url, { ...init, headers, redirect: 'error' })
  if (response.status === 401 && tokenStore.access() === access) tokenStore.set(null)
  return response
}

const request = import.meta.env.VITE_DATA_SOURCE === 'mock'
  ? createRadar('', mockBusinessFetch)
  : createRadar('', sessionFetch)
export const business = createBusiness(request)
