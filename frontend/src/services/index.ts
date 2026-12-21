/**
 * 数据源注册中心：根据 VITE_DATA_SOURCE 选择 Mock 或真实后端实现。
 * 页面只从这里取 api，替换数据源无需改动任何组件。
 */
import type { AuthService, OrdersService, RealtimeService } from './contracts'
import { httpAuth, httpOrders } from './http/httpServices'
import { createWsRealtime } from './http/wsRealtime'
import { createMockRealtime, mockAuth, mockOrders } from './mock/mockServices'

export interface Api {
  auth: AuthService
  orders: OrdersService
  realtime: RealtimeService
  source: 'mock' | 'http'
}

// 直接使用编译期常量，正式构建会把演示实现整体摇树移除
export const api: Api = import.meta.env.VITE_DATA_SOURCE === 'mock'
  ? { auth: mockAuth, orders: mockOrders, realtime: createMockRealtime(), source: 'mock' }
  : { auth: httpAuth, orders: httpOrders, realtime: createWsRealtime(), source: 'http' }

export { ApiError } from './http/client'
export type { AuthService, OrdersService, RealtimeService } from './contracts'
