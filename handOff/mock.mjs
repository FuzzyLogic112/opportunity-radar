// Local in-memory UI demo. No outbound network, no real credentials.
import http from 'node:http'
import {readFileSync} from 'node:fs'
const db=JSON.parse(readFileSync(new URL('./demo.json',import.meta.url)))
const order=db.orders.results[0]
for (const [i,name,bids,site,quote] of [[1,'双语产品手册排版',0,'示例平台','CNY 890'],[2,'Product launch teaser',null,'Example Studio','USD 120'],[3,'Excel macro cleanup',21,'Example Studio','USD 80']]){
 const x=structuredClone(order)
 const intl=i!==1
 const [currency,num]=quote.split(' ')
 Object.assign(x,{id:order.id+i,status:'待评估',client:null,contract_cny:'0.00',source:intl?9:order.source,name,bids,url:'https://example.org/projects/'+i,quick:i===1,score:84-i*12})
 Object.assign(x.latest,{site,name,title:name,url:x.url,bids,low:bids!==null&&bids<=10,quick:x.quick,proof:x.quick?'模拟订单约定当日结算':'',quote,price:Number(num),currency,fx:intl?7:1,budget:quote,brief:name,message:intl?'Hi, my quote for '+name+' is '+quote+' including one revision. Can you send a sample?':'您好，双语手册报价 '+quote+'，两天内提供初稿。'})
 db.orders.results.push(x)
}
db.sources.results.push({...db.sources.results[0],id:9,name:'Example Studio',market:'intl'})
db.runs.results[0].status='review'
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost')
 const [k,id,action]=u.pathname.slice(8).split('/')
 const origin=req.headers.origin||''
 if(/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))res.setHeader('Access-Control-Allow-Origin',origin)
 res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization')
 res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 function send(x,status=200){res.statusCode=status;res.end(JSON.stringify(x))}
 if(req.method==='OPTIONS')return send({})
 if(!u.pathname.startsWith('/api/v3/'))return send({detail:'Use /api/v3/orders/'},404)
 try{
 let raw='';for await(const chunk of req)raw+=chunk
 const body=JSON.parse(raw||'{}')
 const key=k==='settings'?'settings/1':k
 if(!Object.hasOwn(db,key)||key==='review')return send({detail:'Not mocked'},404)
 if(k==='dashboard'){
 const all=db.orders.results
 const stages={}
 for(const x of all)stages[x.status]=(stages[x.status]||0)+1
 return send({...db.dashboard,orders:all.length,low:all.filter(x=>x.latest.low).length,quick:all.filter(x=>x.quick).length,stages,conversion:1/all.length})
 }
 const list=db[key].results
 if(!list)return send(req.method==='PATCH'?Object.assign(db[key],body):db[key])
 if(k==='runs'&&id==='collect')return send({...list[0],status:'queued'},202)
 if(action==='analyze')return send(db.review.items[0])
 if(action==='publish')return send({...list[0],status:'published'})
 if(id){
 const obj=list.find(x=>x.id===Number(id))
 if(!obj)return send({detail:'Not found'},404)
 return send(req.method==='PATCH'?Object.assign(obj,body):obj)
 }
 if(req.method==='POST'){
 const obj={...list[0],...body,id:Math.max(0,...list.map(a=>a.id))+1,created_at:new Date().toISOString()}
 list.unshift(obj);return send(obj,201)
 }
 let rows=list.slice()
 for(const [field,v] of u.searchParams){
 if(field==='page')continue
 if(field==='ordering'){const f=v.replace(/^-/,'');rows.sort((a,b)=>(v.startsWith('-')?-1:1)*String(a[f]).localeCompare(String(b[f]),undefined,{numeric:true}));continue}
 rows=rows.filter(x=>{
 if(field==='search')return JSON.stringify(x).toLowerCase().includes(v.toLowerCase())
 if(field==='max_bids')return x.bids!=null&&x.bids<=Number(v)
 if(field==='min_score')return x.score>=Number(v)
 if(field==='market'&&k==='orders')return db.sources.results.find(a=>a.id===x.source)?.market===v
 if(field==='run'&&k==='orders')return x===order
 return String(x[field])===v})
 }
 send({count:rows.length,next:null,previous:null,results:rows})
 }catch{send({detail:'Invalid demo request'},400)}
})
server.listen(8877,'127.0.0.1',()=>console.log('Demo API http://127.0.0.1:8877/api/v3/orders/'))

