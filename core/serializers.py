from rest_framework import serializers as s
from .models import *

def model_dto(model,locked=()):
    meta=type('Meta',(),dict(model=model,fields='__all__',read_only_fields=locked))
    return type(model.__name__+'Serializer',(s.ModelSerializer,),dict(Meta=meta,__module__=__name__))
ClientDTO=model_dto(Client,['reminded'])
SourceDTO=model_dto(Source,['name','market','count','detail','last_check'])
OrderDTO=model_dto(Order,['url','name','source','score','bids','quick','hourly_cny','hours','latest'])
CandidateDTO=model_dto(Candidate)
RunDTO=model_dto(Run)
ActivityDTO=model_dto(Activity)
class PaymentSerializer(s.ModelSerializer):
    class Meta:
        model=Payment
        exclude=['request_key','request_digest']
PaymentDTO=PaymentSerializer
NoticeDTO=model_dto(Notice,['body'])
class Snapshot(s.Serializer):
    name=s.CharField()
    title=s.CharField()
    site=s.CharField()
    url=s.CharField()
    brief=s.CharField()
    when=s.CharField()
    budget=s.CharField()
    bids=s.IntegerField(allow_null=True)
    hours=s.FloatField()
    price=s.FloatField()
    currency=s.CharField()
    fx=s.FloatField()
    cost=s.FloatField()
    quote=s.CharField()
    rate=s.IntegerField()
    quick=s.BooleanField()
    proof=s.CharField()
    open=s.BooleanField()
    funded=s.BooleanField()
    repeat=s.BooleanField()
    pay=s.CharField()
    rule=s.CharField()
    message=s.CharField()
    risk=s.CharField()
    parts=s.ListField(child=s.IntegerField())
    low=s.BooleanField()
class OrderDTO(OrderDTO):
    latest=Snapshot(read_only=True)
class QuoteDTO(model_dto(Quote,['run','snapshot'])):
    currency=s.RegexField(r'^[A-Z]{3}$')
class ConfigDTO(model_dto(Config)):
    weights=s.ListField(child=s.IntegerField(min_value=0,max_value=100),min_length=5,max_length=5)
    def validate_weights(self,v):
        if sum(v)!=100:raise s.ValidationError('五项之和须为 100')
        return v
class Analysis(s.Serializer):
    name=s.CharField(max_length=240)
    currency=s.RegexField(r'^[A-Z]{3}$')
    price=s.DecimalField(max_digits=12,decimal_places=2,min_value=Decimal('0.01'))
    fx=s.FloatField(min_value=.000001,max_value=1000)
    hours=s.FloatField(min_value=.25,max_value=10000)
    cost=s.FloatField(min_value=0)
    clarity=s.ChoiceField(choices=[0,5,10,15])
    open=s.BooleanField()
    repeat=s.BooleanField(default=False)
    funded=s.BooleanField(default=False)
    quick=s.BooleanField(default=False)
    proof=s.CharField(allow_blank=True,default='')
    risk=s.CharField()
    message=s.CharField(max_length=6000)
    bids=s.IntegerField(min_value=0,allow_null=True,required=False)
    budget=s.CharField(required=False)
    def validate(self,v):
        import math,re
        if not all(math.isfinite(v[k]) for k in ['fx','cost','hours']):raise s.ValidationError('无效数值')
        if (v['funded'] or v['quick']) and not v['proof']:raise s.ValidationError('需要付款证据')
        price=format(v['price'],'f').rstrip('0').rstrip('.')
        if not re.search(r'\b'+v['currency']+r'\s*'+re.escape(price)+r'(?:\.0+)?(?!\d|\.\d)',v['message'].replace(',','')):raise s.ValidationError('话术须包含同币种及金额，例如 USD 50')
        v['price']=float(v['price'])
        if v['price']*v['fx']*.85<=v['cost']:raise s.ValidationError('预计净收益须为正')
        return v

class Approval(Analysis):
    candidate=s.IntegerField(min_value=1,max_value=9223372036854775807)
    url=s.URLField(max_length=1500)
class DraftEntry(s.Serializer):
    candidate=s.IntegerField(min_value=1,max_value=9223372036854775807)
    selected=s.BooleanField()
    fields=s.DictField()
    def validate_fields(self,fields):
        import math
        allowed=set(Analysis().fields)
        for k,v in fields.items():
            if k not in allowed or isinstance(v,(list,dict)) or (isinstance(v,float) and not math.isfinite(v)):
                raise s.ValidationError('草稿含有无效字段')
            if isinstance(v,str) and (len(v)>6000 or chr(0) in v):
                raise s.ValidationError('草稿字段过长或含无效字符')
        return fields

class DraftBody(s.Serializer):
    revision=s.IntegerField(min_value=0)
    entries=DraftEntry(many=True,max_length=500)
    def validate_entries(self,entries):
        if sum(e['selected'] for e in entries)>100:
            raise s.ValidationError('最多勾选 100 条')
        return entries

class DraftState(DraftBody):
    updated_at=s.DateTimeField(allow_null=True)

class ReadCount(s.Serializer):
    updated=s.IntegerField()

class Review(s.Serializer):
    revision=s.IntegerField(min_value=0,required=False)
    items=Approval(many=True,max_length=100)
class Ticket(s.Serializer):
    ticket=s.CharField()
class Summary(s.Serializer):
    orders=s.IntegerField()
    low=s.IntegerField()
    quick=s.IntegerField()
    won=s.IntegerField()
    conversion=s.FloatField()
    stages=s.DictField(child=s.IntegerField())
    income=s.FloatField()
    expenses=s.FloatField()
    profit=s.FloatField()
    outstanding=s.FloatField()
    pipeline=s.FloatField()
    by_source=s.DictField(child=s.FloatField())
    by_month=s.DictField(child=s.FloatField())
class ModelState(s.Serializer):
    provider=s.CharField()
    configured=s.DictField(child=s.BooleanField())


