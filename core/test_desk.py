from django.test import TestCase
from rest_framework.test import APIClient
from .desk import cache
from .models import *
from .tasks import reminders
import secrets

class DeskTest(TestCase):
    def setUp(self):
        from django.contrib.auth.models import User
        User.objects.create(username='owner')
        self.api=APIClient()
        self.token=secrets.token_hex(32)
        cache.setex('desk:login:'+self.token,45,'1')
        self.api.credentials(HTTP_AUTHORIZATION='Bearer '+self.token)
        src=Source.objects.create(name='Demo',market='cn')
        self.o=Order.objects.create(name='Demo',url='https://example.org/1',source=src,latest={'currency':'CNY','fx':1})
        Config.objects.create(pk=1)
        for n in [1,2]:
            r=Run.objects.create(key=str(n),status='published')
            d=dict(name='=formula',site='Demo',price=50,parts=[1,2,3,4,5],hours=2,currency='CNY',low=True,bids=0,quick=False,rate=n,title='Title',brief='abc',quote='CNY 50',message='Hello')
            Quote.objects.create(order=self.o,price=50,currency='CNY',message='Hello',snapshot=d,run=r)
        self.path=f'/desk/leads/{self.o.pk}/'
    def tearDown(self):
        cache.delete('desk:login:'+self.token)
    def test_queries(self):
        self.assertEqual(APIClient().get('/desk/orders/').status_code,401)
        self.assertEqual(self.api.get('/desk/orders/?low=1').json()['results'][0]['rate'],2)
        self.assertEqual(self.api.get('/desk/batches/latest/summary/').json()['medianRate'],2)
        self.assertIn(b"'=formula",self.api.get('/desk/orders/export/').content)
        view=self.api.post('/desk/views/',dict(name='Demo',query={'low':True} ),format='json').json()
        self.assertEqual(self.api.delete('/desk/views/%d/'%view['id']).status_code,204)
    def test_boolean_filters(self):
        for value in ('false','0',''):
            with self.subTest(value=value):
                self.assertEqual(self.api.get('/desk/orders/',{'fast':value}).json()['count'],1)
        self.assertEqual(self.api.get('/desk/orders/?fast=true').json()['count'],0)
        self.assertEqual(self.api.get('/desk/orders/?low=bad').status_code,400)
        self.assertIn(b"'=formula",self.api.get('/desk/orders/export/?fast=0').content)
    def test_follow(self):
        result=self.api.patch(self.path,dict(status='待验收',note='样例',remindAt=timezone.now().isoformat()),format='json')
        self.assertEqual(result.json()['status'],'待验收')
        reminders()
        reminders()
        self.assertEqual(Notice.objects.count(),1)
        self.assertEqual(self.api.patch('/desk/leads/bulk/',{'ids':[self.o.id],'status':'制作中'},format='json').status_code,200)
        self.assertEqual(self.api.get(self.path+'events/').json()[0]['kind'],'status')
        self.assertEqual(self.api.post(self.path+'quotes/',dict(price=200,hours=2,cost=10,message='Test'),format='json').json()['rate'],80)
        self.assertEqual(self.api.get('/desk/orders/').json()['results'][0]['status'],'制作中')

