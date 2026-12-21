import { emitBiz, type BizTopic } from '@/lib/biz'
import {env} from '@/config/env'
import type {RealtimeService} from '../contracts'
import type {RealtimeEvent, RealtimeState} from '@/types/models'
import {request} from './client'

export function createWsRealtime():RealtimeService {
  let socket:WebSocket|undefined, timer:number|undefined, generation=0, retry=0
  const states=new Set<(s:RealtimeState)=>void>(), listeners=new Set<(e:RealtimeEvent)=>void>()
  const set=(s:RealtimeState)=>states.forEach(fn=>fn(s))
  function schedule(id:number) {
    if(id!==generation)return
    set('reconnecting')
    timer=window.setTimeout(()=>open(id),Math.min(30000,1000*2**Math.min(++retry,5)))
  }
  async function open(id:number){
    try{
      const {ticket}=await request<{ticket:string}>('/ticket/',{method:'POST'})
      if(id!==generation)return
      const ws=socket=new WebSocket(env.wsUrl,ticket)
      ws.onopen=()=>{if(retry) emitBiz('orders','runs','sources','clients','payments','notifications','quotes','activities','settings');retry=0;set('open')}
      ws.onclose=()=>schedule(id)
      ws.onmessage=async msg=>{
        try{
          const change=JSON.parse(msg.data)
          if(id!==generation)return
          const topics:Record<string,BizTopic[]> = {
            runs:['runs','orders','quotes','sources'], orders:['orders','activities'],
            notices_read:['notifications'],notifications:['notifications'],payments:['payments'],
            clients:['clients'],sources:['sources'],quotes:['quotes'],activities:['activities'],settings:['settings']
          }
          if(topics[change.kind])emitBiz(...topics[change.kind])
          if(!['runs','orders','notifications'].includes(change.kind))return
          const e=await request<RealtimeEvent|undefined>('/changes/'+change.kind+'/'+change.id+'/')
          if(e && id===generation) listeners.forEach(fn=>fn(e))
        }catch{ /* a reconnect or a deleted record */ }
      }
    }catch{schedule(id)}
  }
  return {
    connect(){set('connecting');void open(++generation)},
    disconnect(){generation++;clearTimeout(timer);socket?.close();set('closed')},
    subscribeBatch(){ /* shared feed, patch matching orders only */ },
    onState(fn){states.add(fn);return ()=>{states.delete(fn)}},
    onEvent(fn){listeners.add(fn);return ()=>{listeners.delete(fn)}},
  }
}
