import secrets
from unittest.mock import patch
from django.contrib.auth.models import User
from django.test import TestCase, TransactionTestCase
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient
from .authentication import cache
from .models import (Candidate, Config, Notice, Order, Payment, ReviewDraft, Run, Source)
from .tasks import dispatch, enqueue

class UnifiedTests(TestCase):
    def setUp(self):
        self.user=User.objects.create(username='owner')
        self.api=APIClient()
        self.session=secrets.token_hex(32)
        cache.setex('desk:login:'+self.session,60,secrets.token_hex(16))
        self.addCleanup(cache.delete,'desk:login:'+self.session)
        self.api.credentials(HTTP_AUTHORIZATION='Bearer '+self.session)
        self.cfg=Config.objects.create(pk=1,weights=[35,25,20,10,10])
        self.src=Source.objects.create(name='Demo',market='cn')
        self.run=Run.objects.create(key='demo',status='review')
        self.candidate=Candidate.objects.create(run=self.run,source=self.src,url='https://example.org/demo',title='Demo')
        self.base=f'/api/v3/runs/{self.run.pk}/'

    def test_shared_access_logout_and_legacy(self):
        paths=['/desk/auth/me/','/api/v3/clients/','/api/v3/dashboard/','/api/v3/settings/1/']
        for path in paths:
            self.assertEqual(self.api.get(path).status_code,200)
            self.assertEqual(APIClient().get(path).status_code,401)
        self.assertEqual(self.api.post('/desk/auth/logout/').status_code,204)
        for path in paths:self.assertEqual(self.api.get(path).status_code,401)
        self.api.credentials(HTTP_AUTHORIZATION='Token '+Token.objects.create(user=self.user).key)
        self.assertEqual(self.api.get(paths[1]).status_code,200)
        self.assertEqual(self.api.get(paths[0]).status_code,401)

    def test_inactive_or_missing_credentials(self):
        self.user.is_active=False
        self.user.save()
        for h in ['Bearer '+self.session,self.session,'Bearer','Bearer nope']:
            self.api.credentials(HTTP_AUTHORIZATION=h)
            for path in ['/desk/auth/me/','/api/v3/orders/']:
                self.assertEqual(self.api.get(path).status_code,401)

    def test_draft_revision_and_atomic_publish(self):
        url=self.base+'draft/'
        self.assertEqual(self.api.get(url).json()['revision'],0)
        entry=dict(candidate=self.candidate.pk,selected=True,fields={'price':'12.','hours':''})
        data=dict(revision=0,entries=[entry])
        for bad in [[entry,entry],[dict(entry,candidate=987654)],[dict(entry,fields={'url':'x'})]]:
            self.assertEqual(self.api.post(url,dict(data,entries=bad),format='json').status_code,400)
        self.assertEqual(self.api.post(url,data,format='json').json()['revision'],1)
        self.assertEqual(self.api.post(url,data,format='json').status_code,409)
        self.assertEqual(self.api.get(url).json()['entries'],[entry])
        pub=self.base+'publish/'
        self.assertEqual(self.api.post(pub,dict(revision=0,items=[]),format='json').status_code,409)
        self.assertTrue(ReviewDraft.objects.exists())
        self.assertEqual(self.api.post(pub,dict(revision=1,items=[]),format='json').status_code,200)
        self.assertFalse(ReviewDraft.objects.exists())
        self.assertEqual(self.api.post(url,data,format='json').status_code,400)

    def test_late_publication_keeps_newest_analysis(self):
        new=Run.objects.create(key='new',status='review')
        c=Candidate.objects.create(run=new,source=self.src,url=self.candidate.url,title='New')
        for row,v in [(c,150),(self.candidate,100)]:
            item=dict(candidate=row.pk,url=row.url,price=str(v),currency='CNY',fx=1,cost=0,open=False,
                      clarity=10,hours=2,risk='check',name=row.title,message=f'报价 CNY {v}')
            p=f'/api/v3/runs/{row.run_id}/publish/'
            self.assertEqual(self.api.post(p,dict(items=[item]),format='json').status_code,200)
        o=Order.objects.get()
        self.assertEqual(o.latest['price'],150)
        self.assertEqual(o.quotes.count(),2)

    def test_payment_idempotency_and_refund(self):
        o=Order.objects.create(source=self.src,name='Example',url=self.candidate.url,contract_cny=350)
        p='/api/v3/payments/'
        def submit(key,amount,kind='income'):
            return self.api.post(p,dict(order=o.pk,kind=kind,amount_cny=amount),format='json',HTTP_IDEMPOTENCY_KEY=key)
        first=submit('abc','100.00')
        self.assertEqual(first.status_code,201)
        self.assertNotIn('request_key',first.json())
        self.assertEqual(submit('abc','100.00').json(),first.json())
        self.assertEqual(submit('abc','200.00').status_code,409)
        self.assertEqual(submit('bad key','10.00').status_code,400)
        self.assertEqual(submit('refund','20.00','refund').status_code,201)
        self.assertEqual(Payment.objects.count(),2)
        d=self.api.get('/api/v3/dashboard/').json()
        self.assertEqual((d['profit'],d['outstanding']),(80,270))

    def test_all_notifications(self):
        Notice.objects.bulk_create([Notice(body=str(i)) for i in range(55)])
        self.assertEqual(len(self.api.get('/desk/notices/').json()),50)
        url='/api/v3/notifications/read-all/'
        self.assertEqual(self.api.post(url).json(),{'updated':55})
        self.assertEqual(self.api.post(url).json(),{'updated':0})
        self.assertEqual(self.api.get('/api/v3/notifications/?read=false').json()['count'],0)
        self.assertEqual(self.api.post('/api/v3/notifications/').status_code,405)

    def test_daily_key_and_manual_retry(self):
        retry=Run.objects.create(key='retry-51-abc')
        manual=enqueue()
        self.assertNotEqual(manual.pk,retry.pk)
        self.assertEqual(manual.pk,enqueue().pk)
        daily=enqueue('daily-2026-12-19')
        self.assertNotEqual(manual.pk,daily.pk)
        self.assertEqual(daily.pk,enqueue(daily.key).pk)
        with patch('core.tasks.collect_run.delay',side_effect=RuntimeError):
            dispatch(manual)
        self.assertEqual(manual.status,'failed')
        self.assertEqual(manual.errors,['队列不可用'])

class SimultaneousWrites(TransactionTestCase):
    def setUp(self):
        self.user=User.objects.create(username='owner')
        self.src=Source.objects.create(name='Demo',market='cn')

    def race(self,url,body,**headers):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from django.db import connections
        barrier=Barrier(2,timeout=10)
        def send(_):
            client=APIClient()
            client.force_authenticate(user=self.user)
            try:
                barrier.wait()
                return client.post(url,body,format='json',**headers)
            finally:
                connections.close_all()
        with patch('core.api.event'),ThreadPoolExecutor(2) as pool:
            return list(pool.map(send,range(2)))

    def test_payment_two_connections(self):
        o=Order.objects.create(source=self.src,name='Demo',url='https://example.org/a')
        rows=self.race('/api/v3/payments/',dict(order=o.pk,kind='income',amount_cny='5.00'),
                       HTTP_IDEMPOTENCY_KEY='test-duplicate')
        self.assertEqual([r.status_code for r in rows],[201,201])
        self.assertEqual(rows[0].json(),rows[1].json())
        self.assertEqual(Payment.objects.count(),1)

    def test_edit_two_connections(self):
        run=Run.objects.create(key='shared',status='review')
        rows=self.race(f'/api/v3/runs/{run.pk}/draft/',dict(revision=0,entries=[]))
        self.assertEqual(sorted(r.status_code for r in rows),[200,409])
        self.assertEqual(ReviewDraft.objects.get().revision,1)

