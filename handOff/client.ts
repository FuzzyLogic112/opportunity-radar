import type {paths,components} from './schema'
type Verb = 'get'|'post'|'patch'
type Routes<M extends Verb> = {[K in keyof paths]: paths[K][M] extends {responses: unknown} ? K : never}[keyof paths]
type Operation<K extends keyof paths,M extends Verb> = NonNullable<paths[K][M]>
type Body<O> = O extends {requestBody: {content: {'application/json':infer B}}} ? {body:B} : O extends {requestBody?: {content: {'application/json':infer B}}} ? {body?:B} : {body?:never}
type Options<O> = (O extends {parameters: {path:infer P}} ? {params:P} : {params?:never}) & (O extends {parameters:{query?:infer Q}} ? {query?:Q} : {query?:never}) & Body<O> & {signal?:AbortSignal}
type Json<R> = R extends {content:{'application/json':infer J}} ? J : never
type Result<O> = O extends {responses:infer R} ? Json<R[keyof R & (200|201|202)]> : never
export type Order = components['schemas']['OrderDTO']
export type Snapshot = components['schemas']['Snapshot']
export class RadarError extends Error {
  constructor(public status:number, public payload:unknown){ super('Radar API '+status) }
}
export function createRadar(origin:string,token?:string){
  const base=origin.replace(/\/$/,'')
  return async function request<M extends Verb,K extends Routes<M>>(method:M,path:K,opts:Options<Operation<K,M>>):Promise<Result<Operation<K,M>>>{
    const route=String(path).replace(/\{(\w+)\}/g,(_,key)=>encodeURIComponent((opts.params as Record<string,number>)[key]))
    const query=new URLSearchParams()
    for(const [k,v] of Object.entries(opts.query??{})) if(v!=null)query.set(k,String(v))
    const headers:Record<string,string>={Accept:'application/json'}
    if(token)headers.Authorization='Token '+token
    if(opts.body!==undefined)headers['Content-Type']='application/json'
    const res=await fetch(base+route+(query.size?'?'+query:''),{method:method.toUpperCase(),headers,body:JSON.stringify(opts.body),signal:opts.signal,cache:'no-store'})
    const raw=await res.text()
    let data:unknown
    try{data=JSON.parse(raw)}catch{throw new RadarError(res.status,raw)}
    if(!res.ok)throw new RadarError(res.status,data)
    return data as Result<Operation<K,M>>
  }
}
export type Radar = ReturnType<typeof createRadar>
export async function subscribe(api:Radar,wsOrigin:string,onEvent:(e:{kind:string,id:number})=>void){
  const {ticket}=await api('post','/api/v3/ws-ticket/',{})
  const socket=new WebSocket(wsOrigin.replace(/\/$/,'')+'/ws/v3/',ticket)
  socket.onmessage=ev=>onEvent(JSON.parse(ev.data))
  return socket
}


