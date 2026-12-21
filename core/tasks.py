import logging,re,os
from uuid import uuid4
from datetime import timedelta
from django.db import transaction
from django.conf import settings
from django.db.models import Q
from celery import shared_task
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import *

def event(kind,pk):
    def emit():
        try:async_to_sync(get_channel_layer().group_send)('updates',dict(type='change',kind=kind,id=pk))
        except Exception:logging.exception('WebSocket unavailable')
    transaction.on_commit(emit)

def notify(body):
    n=Notice.objects.create(body=body)
    event('notifications',n.pk)

def fail_run(pk,message):
    with transaction.atomic():
        now=timezone.now()
        updated=Run.objects.filter(pk=pk,status__in=['queued','collecting']).update(
            status='failed',errors=[message],finished_at=now,updated_at=now)
        if updated:
            event('runs',pk)
            if Config.objects.filter(pk=1,notify=True).exists():
                notify(f'采集 #{pk} 失败 · {message}')

def dispatch(run,site=None):
    try:
        collect_run.delay(run.id,site)
    except Exception:
        fail_run(run.pk,'队列不可用')
        run.refresh_from_db()

@transaction.atomic
def enqueue(key=None):
    config=Config.objects.select_for_update().get(pk=1)
    if key and not config.scheduled:return
    now=timezone.now()
    active=Run.objects.filter(status__in=['queued','collecting'])
    for pk in active.filter(created_at__lt=now-timedelta(minutes=30)).values_list('pk',flat=True):
        fail_run(pk,'任务超时')
    # A retry of one site is never a full run. Scheduled export needs its own daily key.
    if not key:
        current=active.exclude(key__startswith='retry-').first()
        if current:return current
    run,new=Run.objects.get_or_create(key=key or uuid4().hex)
    if new:
        event('runs',run.pk)
        transaction.on_commit(lambda:dispatch(run))
    return run

@shared_task
def morning():
    enqueue('daily-'+str(timezone.localdate()))

@shared_task
def reminders():
    with transaction.atomic():
        if not Config.objects.get(pk=1).notify:return
        for rem in LeadReminder.objects.select_for_update().filter(sent=False,due__lte=timezone.now()):
            rem.sent=True
            rem.save()
            notify('订单跟进提醒 · '+rem.order.name)
        for c in Client.objects.select_for_update().filter(reminded=False,follow_at__lte=timezone.now()):
            c.reminded=True
            c.save()
            notify('客户跟进提醒 · '+c.name)

def matches(row,cfg):
    text=(row['title']+' '+row['brief']).casefold()
    def words(s):return [w.casefold() for word in re.split(r'[,，;；\n]+',s.strip()) if (w:=word.strip())]
    include=words(cfg.keywords)
    return (not include or any(w in text for w in include)) and not any(w in text for w in words(cfg.exclude))

@shared_task
def collect_run(pk,site=None):
    if not Run.objects.filter(id=pk,status='queued').update(status='collecting',updated_at=timezone.now()):return
    event('runs',pk)
    r=Run.objects.get(id=pk)
    try:
        import sources
        from concurrent.futures import ThreadPoolExecutor
        cfg=Config.objects.get(pk=1)
        src=list(Source.objects.filter(enabled=True,**({"name":site} if site else {})))
        if not src:
            fail_run(pk,'没有已启用的采集平台')
            return
        sources.errors.clear()
        with ThreadPoolExecutor(5) as pool:
            results=list(pool.map(sources.fetch,[s.name for s in src]))
        with transaction.atomic():
            r=Run.objects.select_for_update().get(id=pk)
            if r.status!='collecting':return
            seen=set()
            for s,(rows,detail) in zip(src,results):
                unique={x['url']:x for x in rows if x['url'] not in seen and x['url'].startswith('https://') and len(x['url'])<=1500 and matches(x,cfg)}
                seen.update(unique)
                Candidate.objects.bulk_create([Candidate(run=r,source=s,title=x['title'],brief=x['brief'],bids=x['bids'],budget=x['budget'],posted=x['when'],url=x['url']) for x in unique.values()],ignore_conflicts=True)
                Source.objects.filter(pk=s.pk).update(last_check=timezone.now(),updated_at=timezone.now(),count=len(unique),detail=detail)
                r.sources[s.name]=[len(unique),detail]
                if detail not in ('已读取','无匹配或页面变动'):r.errors.append([s.name,detail])
            r.status='review' if any(x[1] in ('已读取','无匹配或页面变动') for x in r.sources.values()) else 'failed'
            r.errors.extend(sources.errors)
            r.finished_at=timezone.now()
            r.save()
            event('runs',r.pk)
            if cfg.notify:notify(f'采集 #{pk} · {r.status} · {r.candidate_set.count()} 条候选')
    except Exception as exc:
        fail_run(pk,type(exc).__name__)
        raise


