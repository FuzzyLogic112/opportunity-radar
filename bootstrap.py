import os,sys,json,sqlite3
from pathlib import Path
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.settings')
import django
django.setup()
from django.db import transaction
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from core.models import *
from sources import ALL_SITES,DOMESTIC
from datetime import datetime

def stamp(s):
    d=datetime.fromisoformat(s)
    return d if d.tzinfo else timezone.make_aware(d)

@transaction.atomic
def seed():
    Config.objects.get_or_create(pk=1,defaults={'weights':[35,25,20,10,10]})
    for site in ALL_SITES:
        Source.objects.get_or_create(name=site,defaults=dict(market='cn' if site in DOMESTIC else 'intl'))
    u,new=User.objects.get_or_create(username='owner')
    if new:
        u.set_unusable_password()
        u.save()
    tok=Token.objects.get_or_create(user=u)[0]
    Path('private').mkdir(exist_ok=True)
    Path('private/api-token.txt').write_text(tok.key)
    if len(sys.argv)==1:return
    file=Path(sys.argv[1]).resolve(strict=True)
    con=sqlite3.connect(file.as_uri()+'?mode=ro',uri=True)
    con.row_factory=sqlite3.Row
    con.execute('begin')
    for row in con.execute('select * from deals_batch order by stamp'):
        tm=stamp(row['stamp'])
        run,new=Run.objects.get_or_create(key='v2-'+row['stamp'],defaults=dict(sources=json.loads(row['sources']),errors=json.loads(row['errors']),status='published',finished_at=tm))
        if not new:continue
        Run.objects.filter(pk=run.id).update(created_at=tm)
        for site,(cnt,detail) in run.sources.items():
            Source.objects.filter(name=site).update(count=cnt,detail=detail,last_check=tm)
        for o in con.execute('select o.*,l.url,l.status,l.note from deals_offer o join deals_lead l on o.lead_id=l.id where batch_id=?',(row['id'],)):
            x=json.loads(o['data'])
            src=Source.objects.get(name=x['site'])
            order,new=Order.objects.get_or_create(url=o['url'],defaults=dict(name=x['name'],source=src,status=o['status'],note=o['note']))
            Order.objects.filter(pk=order.pk).update(latest=x,score=o['score'],hours=x['hours'],hourly_cny=x['rate'],bids=x['bids'],quick=bool(x.get('proof') and x.get('quick')),**({'created_at':tm} if new else {}))
            q=Quote.objects.create(order=order,run=run,currency=x['currency'],price=x['price'],message=x['message'],snapshot=x)
            Quote.objects.filter(pk=q.id).update(created_at=tm)
    for d in con.execute('select * from deals_lead'):
        target=Order.objects.get(url=d['url'])
        assert (target.status,target.note)==(d['status'],d['note'])
    for d in con.execute('select b.stamp,l.url,o.data from deals_offer o join deals_batch b on b.id=o.batch_id join deals_lead l on l.id=o.lead_id'):
        assert Quote.objects.get(order__url=d['url'],run__key='v2-'+d['stamp']).snapshot==json.loads(d['data'])
    print('Verified',Run.objects.count(),Order.objects.count(),Quote.objects.count(),Source.objects.count())
if __name__=='__main__':seed()

