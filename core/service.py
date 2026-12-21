from .tasks import event,notify
from .models import *
from .ranking import rank
from django.db import transaction
from rest_framework.exceptions import ValidationError,APIException

class DraftConflict(APIException):
    status_code=409
    default_detail='草稿已经更新，请重新读取后合并修改'
from django.db.models import Q,Count
from decimal import Decimal
from collections import defaultdict

@transaction.atomic
def publish(run_id,items,revision=None):
    run=Run.objects.select_for_update().get(id=run_id)
    if run.status!='review':raise ValidationError('只可发布待复核批次')
    if revision is not None:
        current=ReviewDraft.objects.filter(run=run).values_list('revision',flat=True).first() or 0
        if current!=revision:
            raise DraftConflict()
    cfg=Config.objects.select_for_update().get(pk=1)
    seen=set()
    for row in items:
        x=row.copy()
        c=run.candidate_set.filter(pk=x.pop('candidate')).first()
        if not c or x['url']!=c.url or c.url in seen:raise ValidationError('候选重复、批次或网址不匹配')
        seen.add(c.url)
        x.update(title=c.title,site=c.source.name,brief=c.brief,when=c.posted,bids=x.get('bids',c.bids),budget=x.get('budget',c.budget),quote=x['currency']+' '+format(Decimal(str(x['price'])).normalize(),'f'))
        rank(x)
        score=round(sum(a*w/n for a,w,n in zip(x['parts'],cfg.weights,[35,25,20,10,10])))
        x["score"]=score
        values=dict(source=c.source,name=x['name'],latest=x,bids=x['bids'],quick=x['quick'],
                    score=score,hourly_cny=x['rate'],hours=x['hours'])
        obj,created=Order.objects.select_for_update().get_or_create(url=c.url,defaults=values)
        if not created:
            # Late review of an older batch adds history without rolling the order back.
            newer=Q(run__created_at__gt=run.created_at) | Q(run__created_at=run.created_at,run_id__gt=run.pk)
            if not obj.quotes.filter(newer).exists():
                for field,value in values.items():setattr(obj,field,value)
                obj.save(update_fields=[*values,'updated_at'])
        Quote.objects.create(order=obj,run=run,snapshot=x,currency=x['currency'],price=x['price'],message=x['message'])
    ReviewDraft.objects.filter(run=run).delete()
    run.status='published'
    run.save()
    if cfg.notify:notify(f'批次 #{run.pk} 已发布 {len(items)} 份报价')
    event('runs',run.pk)
    return run

def summary():
    stages={r['status']:r['n'] for r in Order.objects.values('status').annotate(n=Count('id'))}
    won=sum(stages.get(s,0) for s in ('已成交','制作中','待验收','已完成','已回款'))
    income=expenses=outstanding=pipeline=Decimal(0)
    paid=defaultdict(Decimal)
    by_source=defaultdict(Decimal)
    by_month=defaultdict(Decimal)
    for p in Payment.objects.select_related('order__source'):
        amount=p.amount_cny if p.kind=='income' else -p.amount_cny
        if p.kind in ('income','refund'):
            income+=amount
            paid[p.order_id]+=amount
        else:expenses-=amount
        by_source[p.order.source.name]+=amount
        by_month[timezone.localtime(p.occurred_at).strftime('%Y-%m')]+=amount
    for o in Order.objects.all():
        outstanding+=max(0,o.contract_cny-paid[o.pk]) if o.contract_cny else 0
        if o.status in ('已报价','洽谈中'):pipeline+=Decimal(str(o.latest.get('price',0)))*Decimal(str(o.latest.get('fx',1)))
    total=sum(stages.values())
    return dict(orders=total,low=Order.objects.filter(bids__lte=10).count(),quick=Order.objects.filter(quick=True).count(),won=won,conversion=round(won/max(1,total),4),stages=stages,income=income,expenses=expenses,profit=income-expenses,outstanding=outstanding,pipeline=round(pipeline,2),by_source=by_source,by_month=by_month)


