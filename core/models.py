from django.db import models as m
from django.utils import timezone
from django.core.validators import MinValueValidator
from decimal import Decimal

class Base(m.Model):
    created_at=m.DateTimeField(auto_now_add=True)
    updated_at=m.DateTimeField(auto_now=True)
    class Meta:
        abstract=True
        ordering=['-id']

class Client(Base):
    name=m.CharField(max_length=150)
    contact=m.CharField(max_length=255,blank=True)
    note=m.TextField(blank=True)
    follow_at=m.DateTimeField(null=True,blank=True)
    reminded=m.BooleanField(default=False)

class Source(Base):
    name=m.CharField(max_length=80,unique=True)
    market=m.CharField(max_length=4,choices={'cn':'国内','intl':'海外'})
    enabled=m.BooleanField(default=True)
    count=m.PositiveIntegerField(default=0)
    last_check=m.DateTimeField(null=True)
    detail=m.TextField(blank=True)

class Run(Base):
    key=m.CharField(max_length=90,unique=True)
    status=m.CharField(max_length=20,default='queued')
    sources=m.JSONField(default=dict)
    errors=m.JSONField(default=list)
    finished_at=m.DateTimeField(null=True)

class Candidate(Base):
    run=m.ForeignKey(Run,on_delete=m.CASCADE)
    source=m.ForeignKey(Source,on_delete=m.PROTECT)
    title=m.TextField()
    url=m.URLField(max_length=1500)
    bids=m.PositiveIntegerField(null=True)
    brief=m.TextField()
    budget=m.TextField()
    posted=m.CharField(max_length=150)
    class Meta(Base.Meta):
        constraints=[m.UniqueConstraint(fields=['run','url'],name='candidate_run_url')]

class Order(Base):
    url=m.URLField(max_length=1500,unique=True)
    name=m.CharField(max_length=250)
    source=m.ForeignKey(Source,on_delete=m.PROTECT)
    client=m.ForeignKey(Client,null=True,blank=True,on_delete=m.SET_NULL)
    status=m.CharField(max_length=20,choices={s:s for s in ['待评估','已收藏','待报价','已报价','洽谈中','已成交','制作中','待验收','已完成','已回款','已放弃']},default='待评估')
    note=m.TextField(blank=True)
    score=m.PositiveSmallIntegerField(default=0)
    bids=m.PositiveIntegerField(null=True)
    quick=m.BooleanField(default=False)
    hourly_cny=m.IntegerField(default=0)
    hours=m.FloatField(default=1)
    latest=m.JSONField(default=dict)
    contract_cny=m.DecimalField(max_digits=14,decimal_places=2,default=0,validators=[MinValueValidator(0)])
    class Meta:
        ordering=['-score','-id']

class Quote(Base):
    order=m.ForeignKey(Order,related_name='quotes',on_delete=m.PROTECT)
    run=m.ForeignKey(Run,on_delete=m.PROTECT,null=True,blank=True)
    currency=m.CharField(max_length=3)
    price=m.DecimalField(max_digits=14,decimal_places=2,validators=[MinValueValidator(Decimal('0.01'))])
    message=m.TextField()
    snapshot=m.JSONField(default=dict)
    class Meta(Base.Meta):
        constraints=[m.UniqueConstraint(fields=['order','run'],name='quote_run_order')]

class Activity(Base):
    order=m.ForeignKey(Order,on_delete=m.PROTECT)
    body=m.TextField()

class ReviewDraft(Base):
    run=m.OneToOneField(Run,on_delete=m.CASCADE)
    revision=m.PositiveIntegerField(default=0)
    entries=m.JSONField(default=list)

class Payment(Base):
    request_key=m.CharField(max_length=100,null=True,unique=True,editable=False)
    request_digest=m.CharField(max_length=64,null=True,editable=False)
    order=m.ForeignKey(Order,on_delete=m.PROTECT)
    kind=m.CharField(max_length=16,choices={v:v for v in ['income','fee','ai','cost','refund']})
    amount_cny=m.DecimalField(max_digits=14,decimal_places=2,validators=[MinValueValidator(Decimal('0.01'))])
    occurred_at=m.DateTimeField(default=timezone.now)
    note=m.TextField(blank=True)

class Notice(Base):
    body=m.TextField()
    read=m.BooleanField(default=False)

class Config(Base):
    keywords=m.TextField(blank=True)
    exclude=m.TextField(blank=True)
    scheduled=m.BooleanField(default=True)
    weights=m.JSONField(default=list)
    provider=m.CharField(max_length=24,choices={k:k for k in ['codex','openai','gemini','local']},default='codex')
    notify=m.BooleanField(default=True)


class DeskView(Base):
    name=m.CharField(max_length=100)
    query=m.JSONField(default=dict)

class LeadReminder(Base):
    order=m.OneToOneField(Order,on_delete=m.CASCADE,related_name='reminder')
    due=m.DateTimeField(null=True)
    sent=m.BooleanField(default=False)
