import {createRadar} from './client'
export async function example(){
  const api=createRadar('http://127.0.0.1:8877')
  const {results}=await api('get','/api/v3/orders/',{query:{market:'cn',max_bids:10,ordering:'-score'}})
  if(!results.length)return
  const order=results[0]
  console.log(order.name,order.latest.message)
  const params={id:order.id}
  await api('patch','/api/v3/orders/{id}/',{params,body:{status:'已收藏',note:'等样表'}})
  await api('post','/api/v3/quotes/',{body:{order:order.id,currency:'CNY',price:'350.00',message:'初稿两天，报价 CNY 350。'}})
  return api('get','/api/v3/dashboard/',{})
}

