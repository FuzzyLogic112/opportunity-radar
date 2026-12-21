/** 运行时配置：只读取 VITE_ 前缀的公开变量，不包含任何密钥。 */
const raw = import.meta.env

export type DataSource = 'mock' | 'http'

function resolveWsUrl(u: string): string {
  if (/^wss?:\/\//.test(u)) return u
  if (typeof location === 'undefined') return u
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.host}${u.startsWith('/') ? '' : '/'}${u}`
}

export const env = {
  dataSource: (raw.VITE_DATA_SOURCE === 'mock' ? 'mock' : 'http') as DataSource,
  apiBaseUrl: (raw.VITE_API_BASE_URL || '/desk').replace(/\/$/, ''),
  wsUrl: resolveWsUrl(raw.VITE_WS_URL || '/ws/v3/'),
  mockLatency: Number(raw.VITE_MOCK_LATENCY ?? 280) || 0,
  isMock: raw.VITE_DATA_SOURCE === 'mock',
}
