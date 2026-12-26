"""Same-origin workbench adapter. The original /api/v3 contract stays independent."""
from collections import Counter
import csv,secrets,statistics,re,math
from pathlib import Path
import mimetypes
from decimal import Decimal
from django.conf import settings
from django.http import HttpResponse,Http404
from django.shortcuts import get_object_or_404 as one
from django.db import transaction
from django.db.models import Count
from django.views.decorators.http import require_GET
from django.utils import timezone
from rest_framework.decorators import api_view,authentication_classes,permission_classes,schema
from rest_framework.response import Response
from rest_framework import serializers as s
from datetime import timedelta
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from rest_framework.exceptions import AuthenticationFailed
from .authentication import cache, owner, WorkbenchAuthentication, SESSION_TTL, issue_ticket
from .models import Order,Quote,Source,Run,Activity,LeadReminder,DeskView,Notice
from .tasks import event,dispatch


user=dict(id=1,username='owner',displayName='工作台管理员')
states=[k for k,_ in Order._meta.get_field('status').choices]

@require_GET
def web(request,path='index.html'):
    asset=settings.BASE/'web-dist'/path
    if not asset.is_file():raise Http404
    mime={'.js':'text/javascript','.css':'text/css','.html':'text/html'}[asset.suffix] if asset.suffix in ('.js','.css','.html') else mimetypes.guess_type(path)[0] or 'application/octet-stream'
    response=HttpResponse(asset.read_bytes(),content_type=mime+'; charset=utf-8')
    response['Cache-Control']='no-cache'
    response['Content-Security-Policy']="default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:8876 ws://localhost:8876; frame-ancestors 'none'; base-uri 'none'"
    return response

def check(ok,msg='参数有误'):
    if not ok:raise s.ValidationError({'detail':msg})

def integer(value):
    return s.IntegerField(min_value=1,max_value=2147483647).run_validation(value)

def iso(t):return timezone.localtime(t).isoformat() if t else None

def batch(r):
    return dict(id=r.id,stamp=iso(r.created_at),stale=timezone.localdate(r.created_at)!=timezone.localdate(),total=r.total)

def lead(o):
    return dict(id=o.pk,note=o.note,status=o.status,remindAt=iso(o.reminder.due) if hasattr(o,'reminder') else None,updatedAt=iso(o.updated_at))

def snapshot(q):
    x=q.snapshot.copy()
    x.setdefault('days',str(max(1,math.ceil(x['hours']/8))))
    x.setdefault('clarity',0)
    x.update(lead(q.order),score=x.get('score',q.order.score if q.snapshot==q.order.latest else sum(x['parts'])),url=q.order.url)
    return x

def source(site,n,state,count=0,task='idle'):
    return dict(site=site,candidates=n,selected=count,status=state,ok=state=='已读取',task=task)

def issues(errors):
    counts=Counter()
    for error in errors:
        site,msg=error if isinstance(error,list) and len(error)==2 else ['系统',str(error)]
        if site.startswith('https://m.zbj.com/'):
            site='猪八戒'
            msg='详情链接失效' if msg=='404' else '详情读取失败'
        counts[site,msg]+=1
    return [[site,f'{n} 条{msg}' if n>1 else msg] for (site,msg),n in counts.items()]

def summary(r,rows):
    statuses=Counter(x['status'] for x in rows)
    sites=Counter(x['site'] for x in rows)
    points=[dict({k:x[k] for k in ('id','name','site','score','bids','rate','currency','status','low')},fast=bool(x['quick'] and x['proof'])) for x in rows]
    return dict(batchId=r.id,stamp=iso(r.created_at),stale=batch(r)['stale'],total=len(rows),
        low=sum(x['low'] for x in rows),unknownBids=sum(x['bids'] is None for x in rows),fast=sum(p['fast'] for p in points),
        medianRate=statistics.median([x['rate'] for x in rows] or [0]),topScore=max([x['score'] for x in rows] or [0]),
        pipeline=statuses['已报价']+statuses['洽谈中'],won=sum(statuses[k] for k in ['已成交','制作中','待验收','已完成','已回款']),
        statusCounts={k:statuses[k] for k in states},points=points,
        sources=[source(k,v[0],v[1],sites[k]) for k,v in r.sources.items()],
        errors=issues(r.errors))

def order_data(path,params):
    runs=Run.objects.filter(status='published').annotate(total=Count('quote')).order_by('-created_at','-id')
    if path=='batches':return Response([batch(r) for r in runs])
    key=path.split('/')[1] if path.startswith('batches/') else params.get('batch','latest')
    r=runs.first() if key=='latest' else one(runs,pk=integer(key))
    if not r:raise Http404
    qs=r.quote_set.select_related('order__reminder')
    if path.startswith('orders/') and path!='orders/export':
        return Response(snapshot(one(qs,order_id=integer(path.split('/')[1]))))
    rows=[snapshot(q) for q in qs]
    if path.startswith('batches/'):return Response(summary(r,rows))
    for k in ('site','status'):
        if params.get(k):rows=[x for x in rows if x[k]==params[k]]
    if params.get('market'):rows=[x for x in rows if ('国内' if x['currency']=='CNY' else '海外')==params['market']]
    flag=s.BooleanField()
    if flag.run_validation(params.get('low') or False):rows=[x for x in rows if x['low']]
    if flag.run_validation(params.get('fast') or False):rows=[x for x in rows if x['quick'] and x['proof']]
    term=params.get('q','').strip().casefold()
    if term:rows=[x for x in rows if term in ' '.join(x[k] for k in ['name','title','site','brief','note']).casefold()]
    order=params.get('ordering','-score')
    rows.sort(key=lambda x:{'-score':-x['score'],'-rate':-x['rate'],'hours':x['hours'],'bids':x['bids'] if x['bids']!=None else math.inf}.get(order,-x['score']))
    if path=='orders/export':
        response=HttpResponse(content_type='text/csv; charset=utf-8')
        response.write('\ufeff')
        w=csv.writer(response)
        w.writerow(['项目','来源','分数','投标数','报价','预计时薪','跟进状态','链接','报价话术','备注'])
        for x in rows:
            vals=[x[k] for k in ('name','site','score','bids','quote','rate','status','url','message','note')]
            w.writerow(["'"+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v for v in vals])
        return response
    p=integer(params.get('page',1))
    n=min(integer(params.get('page_size',20)),200)
    return Response(dict(count=len(rows),page=p,pageSize=n,results=rows[(p-1)*n:p*n]))

def activity(a):
    tag,_,body=a.body.partition('|')
    known=tag in ['note','status','quote','remind','copy','system']
    return dict(id=a.pk,leadId=a.order_id,kind=tag if known else 'system',text=body if known else a.body,at=iso(a.created_at),actor='我')

def quote(q):
    x=q.snapshot
    return dict(id=q.id,leadId=q.order_id,hours=x.get('hours',q.order.hours),cost=x.get('cost',0),rate=x.get('rate',q.order.hourly_cny),
        price=float(q.price),currency=q.currency,message=q.message,createdAt=iso(q.created_at))

@transaction.atomic
def edit_leads(ids,data):
    objs=list(Order.objects.select_for_update().filter(pk__in=ids).order_by('id'))
    check(len(objs)==len(ids)>0)
    for o in objs:
        def log(k,text):Activity.objects.create(order=o,body=k+'|'+text)
        if 'status' in data:
            check(data['status'] in states)
            if data['status']!=o.status:log('status',o.status+' → '+data['status'])
            o.status=data['status']
        if 'note' in data:
            note=s.CharField(allow_blank=True,max_length=5000,trim_whitespace=False).run_validation(data['note'])
            if note!=o.note:log('note',note or '清空备注')
            o.note=note
        if 'remindAt' in data:
            due=s.DateTimeField(allow_null=True).run_validation(data['remindAt'])
            reminder,_=LeadReminder.objects.get_or_create(order=o)
            if reminder.due!=due:
                reminder.due=due
                reminder.sent=False
                reminder.save()
                log('remind',('提醒时间 '+iso(due)) if due else '取消提醒')
        o.save()
        event('orders',o.pk)
    return objs

def check_method(want,method):
    from rest_framework.exceptions import MethodNotAllowed
    if method not in want.split():raise MethodNotAllowed(method)

def handle_leads(path,method,data):
    bits=path.split('/')
    if bits[1]=='bulk':
        check_method('PATCH',method)
        ids=s.ListField(child=s.IntegerField(min_value=1),max_length=200).run_validation(data.get('ids'))
        edit_leads(ids,dict(status=data.get('status')))
        return Response({'updated':ids})
    pk=integer(bits[1])
    if len(bits)==2:
        check_method('PATCH',method)
        return Response(lead(edit_leads([pk],data)[0]))
    check_method('GET POST',method)
    o=one(Order,pk=pk)
    if bits[2]=='events':
        if method=='GET':return Response([activity(a) for a in o.activity_set.all()])
        check(data.get('kind') in ['note','copy','quote','system','status','remind'])
        text=s.CharField(max_length=5000).run_validation(data.get('text'))
        return Response(activity(Activity.objects.create(order=o,body=data['kind']+'|'+text)))
    if method=='GET':return Response([quote(q) for q in o.quotes.all()])
    price=s.DecimalField(14,2,min_value=Decimal("0.01")).run_validation(data.get('price'))
    h=s.FloatField(min_value=.01,max_value=100000).run_validation(data.get('hours'))
    cost=s.FloatField(min_value=0,max_value=1e10).run_validation(data.get('cost'))
    check(math.isfinite(h) and math.isfinite(cost))
    message=s.CharField(max_length=15000).run_validation(data.get('message'))
    fx=o.latest['fx']
    rate=math.floor((float(price)*fx*.85-cost)/h+.5)
    with transaction.atomic():
        q=Quote.objects.create(order=o,price=price,currency=o.latest['currency'],message=message,snapshot=dict(cost=cost,hours=h,rate=rate,fx=fx))
        Activity.objects.create(order=o,body=f'quote|保存报价 {q.currency} {price} · {h:g} 小时')
        event('quotes',q.pk)
    return Response(quote(q))

def saved(v):return dict(id=v.pk,name=v.name,query=v.query,createdAt=iso(v.created_at))

@api_view(['GET','POST','PATCH','DELETE'])
@authentication_classes([])
@permission_classes([])
@schema(None)
def desk(req,path):
    method=req.method
    data=req.data
    check(isinstance(data,dict))
    if path=='auth/token':
        check_method('POST',method)
        pw=data.get('password')
        check(isinstance(pw,str) and 0<len(pw)<200,'请输入密码')
        attempts=cache.incr('desk:attempts')
        if attempts==1 or cache.ttl('desk:attempts')<0:cache.expire('desk:attempts',60)
        if attempts>15:return Response({'detail':'请一分钟后再试'},status=429)
        password_file=settings.BASE/'private/workbench-password.txt'
        saved_password=password_file.read_bytes().strip() if password_file.exists() else b''
        valid=bool(saved_password) and secrets.compare_digest(pw.encode(),saved_password)
        account=owner()
        if not account or data.get('username')!='owner' or not (valid or cache.getdel('desk:launch:'+pw)):
            return Response({'detail':'账号或密码不正确'},401)
        cache.delete('desk:attempts')
        token=secrets.token_hex(32)
        cache.setex('desk:login:'+token,SESSION_TTL,secrets.token_hex(16))
        expires=timezone.now()+timedelta(seconds=SESSION_TTL)
        return Response(dict(user=dict(user,id=account.pk),access=token,expiresAt=iso(expires)))
    try:
        authenticated=WorkbenchAuthentication().authenticate(req)
    except AuthenticationFailed:
        authenticated=None
    if not authenticated:
        return Response({'detail':'请重新登录'},401,headers={'WWW-Authenticate':'Bearer'})
    account,token=authenticated
    if path=='auth/me':
        check_method('GET',method)
        return Response(dict(user,id=account.pk))
    if path=='auth/logout':
        check_method('POST',method)
        channel=cache.getdel('desk:login:'+token)
        if channel and len(channel)==32:
            try:
                async_to_sync(get_channel_layer().group_send)('login.'+channel.decode(),{'type':'revoked'})
            except Exception:
                # Session already revoked. The socket rechecks it on every change.
                import logging
                logging.exception('WebSocket logout signal unavailable')
        return Response(status=204)
    if path=='ticket':
        check_method('POST',method)
        return Response(issue_ticket(token))
    if re.fullmatch(r'batches(/(latest|\d+)/summary)?|orders(/(export|\d+))?',path):
        check_method('GET',method)
        return order_data(path,req.query_params)
    if re.fullmatch(r'leads/(bulk|\d+(/(quotes|events))?)',path):
        return handle_leads(path,method,data)
    if path=='views':
        check_method('GET POST',method)
        if method=='GET':return Response([saved(v) for v in DeskView.objects.all()])
        name=s.CharField(max_length=100).run_validation(data.get('name'))
        query=data.get('query')
        check(isinstance(query,dict) and all(k in ['q','market','site','status','low','fast','sort','pageSize'] and isinstance(v,(str,bool,int)) for k,v in query.items()))
        return Response(saved(DeskView.objects.create(name=name,query=query)))
    if path.startswith('views/'):
        check_method('DELETE',method)
        one(DeskView,id=integer(path.split('/')[1])).delete()
        return Response(status=204)
    if path.startswith('sources/') and path.endswith('/retry'):
        check_method('POST',method)
        src=one(Source,name=path.split('/')[1],enabled=True)
        check(cache.set('retry:'+str(src.pk),'1',nx=True,ex=60),'刚刚重试过，请稍后再试')
        run=Run.objects.create(key=f'retry-{src.id}-'+secrets.token_hex(8))
        dispatch(run,src.name)
        if run.status=='failed':
            cache.delete('retry:'+str(src.pk))
            return Response({'detail':'采集队列不可用','run':run.pk},status=503)
        return Response(source(src.name,src.count,'排队中',task='queued'))
    if path=='notices':
        check_method('GET POST',method)
        if method=='POST':
            ids=s.ListField(child=s.IntegerField(min_value=1),max_length=50).run_validation(data.get('ids',[]))
            if Notice.objects.filter(read=False,pk__in=ids).update(read=True,updated_at=timezone.now()):
                event('notices_read',0)
            return Response(status=204)
        return Response([dict(id=str(n.pk),text=n.body,at=iso(n.created_at),level='info',read=n.read) for n in Notice.objects.all()[:50]])
    if path.startswith('changes/'):
        check_method('GET',method)
        _,kind,pk=path.split('/')
        pk=integer(pk)
        now=timezone.now().isoformat()
        if kind=='orders':
            return Response(dict(type='order.updated',at=now,order=lead(one(Order,id=pk))))
        if kind=='notifications':
            n=one(Notice,id=pk)
            return Response(dict(type='notice',at=now,level='info',text=n.body,key=str(pk)))
        if kind=='runs':
            r=one(Run.objects.annotate(total=Count('quote')),pk=pk)
            if r.status=='published':return Response(dict(type='batch.created',at=now,batch=batch(r)))
            if r.key.startswith('retry-'):
                if r.status in ('queued','collecting'):return Response(status=204)
                site=Source.objects.get(pk=r.key.split('-')[1])
                n,state=r.sources.get(site.name,[0,'采集失败'])
                return Response(dict(type='source.status',at=now,source=source(site.name,n,state,task='done' if r.status=='review' else 'failed')))
        return Response(status=204)
    raise Http404
