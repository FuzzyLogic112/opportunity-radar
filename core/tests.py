from django.test import TestCase
from rest_framework.test import APIClient
from .models import *
from django.contrib.auth.models import User
from django.utils import timezone
from .tasks import reminders
import json,os
from pathlib import Path

class Flows(TestCase):
    def setUp(self):
        self.api=APIClient()
        self.api.force_authenticate(user=User.objects.create(username='demo'))
        self.base='/api/v3/'
        self.src=Source.objects.create(name='示例平台',market='cn',count=3)
        self.runobj=Run.objects.create(key='demo',status='review',sources={'示例平台':[3,'已读取']})
        self.config=Config.objects.create(id=1,weights=[35,25,20,10,10])
        self.candidate=Candidate.objects.create(title='库存表整理',brief='按货号合并两张表并列出差异',budget='200–500 元',posted='今天',source=self.src,url='https://example.org/orders/1',run=self.runobj,bids=3)
        self.item=dict(candidate=self.candidate.pk,url=self.candidate.url,name='库存表整理',currency='CNY',price='350.00',fx=1,hours=3,cost=10,clarity=15,open=True,risk='先确认脱敏样本',message='您好，可以按货号合并两张表，报价 CNY 350，含一次修改，两天交付。可否提供脱敏样表？')
        self.publish='runs/'+str(self.runobj.id)+'/publish/'
    def call(self,path,body=None,method='post',status=None):
        r=getattr(self.api,method)(self.base+path,body,format='json')
        self.assertIn(r.status_code,[status] if status else [200,201],str(r.data)[:160])
        return r.json()
    def test_atomic(self):
        self.call(self.publish,{'items':[self.item,self.item]},status=400)
        self.assertFalse(Order.objects.exists())
        self.call(self.publish,{'items':[dict(self.item,quick=True)]},status=400)
        self.call(self.publish,{'items':[dict(self.item,url='https://example.org/') ]},status=400)
        self.call('settings/1/',{'weights':[20]*4},'patch',400)
    def test_security(self):
        self.assertEqual(APIClient().get(self.base+'orders/').status_code,401)
        self.call('clients/',{'name':'客户','follow_at':timezone.now().isoformat()})
        reminders()
        reminders()
        self.assertEqual(Notice.objects.count(),1)
    def test_crm(self):
        self.call(self.publish,{'items':[self.item]})
        self.call(self.publish,{'items':[self.item]},status=400)
        o=Order.objects.get()
        c=self.call('clients/',{'name':'示例工作室','contact':'demo@example.org'})
        self.call(f'orders/{o.pk}/',{'status':'已成交','contract_cny':'350.00','client':c['id']},'patch')
        self.call('quotes/',{'order':o.pk,'price':'350.00','currency':'CNY','message':'含一轮修改。'})
        self.call('payments/',{'order':o.pk,'amount_cny':'-1','kind':'fee'},status=400)
        for kind,val in [('income','200'),('fee','10'),('refund','25')]:
            self.call('payments/',{'order':o.pk,'amount_cny':val,'kind':kind})
        d=self.call('dashboard/',method='get')
        self.assertEqual((d['profit'],d['outstanding']),(165,175))
        self.assertEqual(self.call('orders/?market=cn&max_bids=5',method='get')['count'],1)
        self.assertEqual(Activity.objects.count(),1)
        if os.getenv('EXPORT_DEMO'):
            export={}
            for p in ['orders','quotes','runs','clients','candidates','payments','activities','sources','notifications','settings/1','dashboard','providers']:
                export[p]=self.call(p+'/',method='get')
            export['review']={'items':[self.item]}
            Path('handOff/demo.json').write_text(json.dumps(export,ensure_ascii=False,indent=2),encoding='utf8')

