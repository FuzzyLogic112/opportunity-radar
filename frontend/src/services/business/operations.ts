import type { Radar } from './client'
import type { components, operations } from './schema'

type S = components['schemas']
type Query<K extends keyof operations> = operations[K]['parameters']['query']

/** 按资源提供有类型的读写方法。页面从 @/services/business 导入 business。 */
export function createBusiness(request: Radar) {
  return {
    activities: {
      list: (query?: Query<'api_v3_activities_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/activities/', { query, signal }),
      create: (body: S['ActivityRequest']) =>
        request('post', '/api/v3/activities/', { body }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/activities/{id}/', { params: { id }, signal }),
    },
    candidates: {
      list: (query?: Query<'api_v3_candidates_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/candidates/', { query, signal }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/candidates/{id}/', { params: { id }, signal }),
      analyze: (id: number) =>
        request('post', '/api/v3/candidates/{id}/analyze/', { params: { id } }),
    },
    clients: {
      list: (query?: Query<'api_v3_clients_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/clients/', { query, signal }),
      create: (body: S['ClientRequest']) =>
        request('post', '/api/v3/clients/', { body }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/clients/{id}/', { params: { id }, signal }),
      update: (id: number, body: S['PatchedClientRequest']) =>
        request('patch', '/api/v3/clients/{id}/', { params: { id }, body }),
    },
    dashboard: {
      get: (signal?: AbortSignal) =>
        request('get', '/api/v3/dashboard/', { signal }),
    },
    notifications: {
      readAll: () => request('post', '/api/v3/notifications/read-all/', {}),
      list: (query?: Query<'api_v3_notifications_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/notifications/', { query, signal }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/notifications/{id}/', { params: { id }, signal }),
      update: (id: number, body: S['PatchedNoticeRequest']) =>
        request('patch', '/api/v3/notifications/{id}/', { params: { id }, body }),
    },
    orders: {
      list: (query?: Query<'api_v3_orders_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/orders/', { query, signal }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/orders/{id}/', { params: { id }, signal }),
      update: (id: number, body: S['PatchedOrderDTORequest']) =>
        request('patch', '/api/v3/orders/{id}/', { params: { id }, body }),
    },
    payments: {
      list: (query?: Query<'api_v3_payments_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/payments/', { query, signal }),
      create: (body: S['PaymentRequest'], idempotencyKey?: string) =>
        request('post', '/api/v3/payments/', { body, idempotencyKey }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/payments/{id}/', { params: { id }, signal }),
    },
    providers: {
      get: (signal?: AbortSignal) =>
        request('get', '/api/v3/providers/', { signal }),
    },
    quotes: {
      list: (query?: Query<'api_v3_quotes_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/quotes/', { query, signal }),
      create: (body: S['QuoteDTORequest']) =>
        request('post', '/api/v3/quotes/', { body }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/quotes/{id}/', { params: { id }, signal }),
    },
    runs: {
      draft: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/runs/{id}/draft/', { params: { id }, signal }),
      saveDraft: (id: number, body: S['DraftBodyRequest']) =>
        request('post', '/api/v3/runs/{id}/draft/', { params: { id }, body }),
      list: (query?: Query<'api_v3_runs_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/runs/', { query, signal }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/runs/{id}/', { params: { id }, signal }),
      publish: (id: number, body: S['ReviewRequest']) =>
        request('post', '/api/v3/runs/{id}/publish/', { params: { id }, body }),
      collect: () =>
        request('post', '/api/v3/runs/collect/', {}),
    },
    settings: {
      get: (signal?: AbortSignal) =>
        request('get', '/api/v3/settings/{id}/', { params: { id: 1 }, signal }),
      update: (body: S['PatchedConfigDTORequest']) =>
        request('patch', '/api/v3/settings/{id}/', { params: { id: 1 }, body }),
    },
    sources: {
      list: (query?: Query<'api_v3_sources_list'>, signal?: AbortSignal) =>
        request('get', '/api/v3/sources/', { query, signal }),
      get: (id: number, signal?: AbortSignal) =>
        request('get', '/api/v3/sources/{id}/', { params: { id }, signal }),
      update: (id: number, body: S['PatchedSourceRequest']) =>
        request('patch', '/api/v3/sources/{id}/', { params: { id }, body }),
    },
    realtime: {
      ticket: () =>
        request('post', '/api/v3/ws-ticket/', {}),
    },
  }
}
