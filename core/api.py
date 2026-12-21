import hashlib,json,re
from django_filters import rest_framework as filters
from rest_framework import mixins,viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError
from drf_spectacular.utils import extend_schema, OpenApiParameter
from drf_spectacular.authentication import TokenScheme
from .authentication import WorkbenchAuthentication, issue_ticket
from .service import DraftConflict

class WorkbenchScheme(TokenScheme):
    target_class = WorkbenchAuthentication
    priority = 1
    name = 'workbenchBearer'
from .serializers import *
from .service import event,transaction,publish,summary
from .tasks import enqueue

class BaseView(viewsets.ReadOnlyModelViewSet):
    ordering_fields=['id','created_at','updated_at']
    def write(self,serializer):
        with transaction.atomic():
            obj=serializer.save()
            event(self.basename,obj.pk)
    perform_create=perform_update=write
class Editable(mixins.UpdateModelMixin,BaseView):
    http_method_names=['get','patch','head','options']
class Add(mixins.CreateModelMixin,BaseView):pass
class Manage(mixins.UpdateModelMixin,Add):
    http_method_names=['get','post','patch','head','options']
class ClientView(Manage):
    queryset=Client.objects.all()
    serializer_class=ClientDTO
    search_fields=['name','contact','note']
    ordering_fields=['id','name','follow_at']
    @transaction.atomic
    def perform_update(self,serializer):
        serializer.instance=Client.objects.select_for_update().get(pk=serializer.instance.pk)
        if 'follow_at' in serializer.validated_data:serializer.validated_data['reminded']=False
        self.write(serializer)
class Sources(Editable):
    queryset=Source.objects.all()
    serializer_class=SourceDTO
    @transaction.atomic
    def perform_update(self,serializer):
        serializer.instance=Source.objects.select_for_update().get(pk=serializer.instance.pk)
        self.write(serializer)
    filterset_fields=['enabled','market']
class Runs(BaseView):
    queryset=Run.objects.all()
    serializer_class=RunDTO
    filterset_fields=['status']
    @extend_schema(request=None,responses={202:RunDTO})
    @action(detail=False,methods=['post'],filter_backends=[],pagination_class=None)
    def collect(self,request):
        run=enqueue()
        if run.status=='failed':
            return Response({'detail':'采集任务未能排队，请检查队列','run':run.pk},status=503)
        return Response(RunDTO(run).data,status=202)
    @extend_schema(responses=DraftState)
    @action(detail=True,methods=['get'],filter_backends=[],pagination_class=None)
    def draft(self,request,pk=None):
        obj=ReviewDraft.objects.filter(run=self.get_object()).first()
        return Response(DraftState(obj).data if obj else dict(revision=0,entries=[],updated_at=None))

    @extend_schema(request=DraftBody,responses={200:DraftState})
    @draft.mapping.post
    @transaction.atomic
    def save_draft(self,request,pk=None):
        body=DraftBody(data=request.data)
        body.is_valid(raise_exception=True)
        entries=body.validated_data['entries']
        run=Run.objects.select_for_update().get(pk=self.get_object().pk)
        if run.status!='review':
            raise ValidationError('仅待复核批次可保存草稿')
        ids=[x['candidate'] for x in entries]
        if run.candidate_set.filter(pk__in=ids).count()!=len(ids):
            raise ValidationError('候选重复或不属于本批次')
        obj=ReviewDraft.objects.filter(run=run).first() or ReviewDraft(run=run)
        if obj.revision!=body.validated_data['revision']:
            raise DraftConflict()
        obj.entries=entries
        obj.revision+=1
        obj.save()
        event('drafts',run.pk)
        return Response(DraftState(obj).data)

    @extend_schema(request=Review,responses=RunDTO)
    @action(detail=True,methods=['post'],filter_backends=[],pagination_class=None)
    def publish(self,request,pk=None):
        ser=Review(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response(RunDTO(publish(self.get_object().pk,**ser.validated_data)).data)
class Candidates(BaseView):
    queryset=Candidate.objects.all()
    serializer_class=CandidateDTO
    filterset_fields=['source','run']
    search_fields=['title','brief']
    ordering_fields=['bids','created_at','id']
    @extend_schema(request=None,responses=Analysis)
    @action(detail=True,methods=['post'],filter_backends=[],pagination_class=None)
    def analyze(self,request,pk=None):
        from .provider import draft
        candidate=self.get_object()
        if candidate.run.status!='review':
            raise ValidationError('只能对待复核批次生成草稿')
        return Response(draft(candidate))
class OrderFilter(filters.FilterSet):
    market=filters.ChoiceFilter(field_name='source__market',choices=Source._meta.get_field('market').choices)
    max_bids=filters.NumberFilter(field_name='bids',lookup_expr='lte')
    min_score=filters.NumberFilter(field_name='score',lookup_expr='gte')
    run=filters.NumberFilter(field_name='quotes__run_id')
    class Meta:
        model=Order
        fields=['source','client','status','quick']
class Orders(Editable):
    serializer_class=OrderDTO
    queryset=Order.objects.all()
    filterset_class=OrderFilter
    search_fields=['name','note','url','latest__title']
    ordering_fields=['score','hours','hourly_cny','bids','created_at','updated_at','id']
    def perform_update(self,serializer):
        with transaction.atomic():
            old=Order.objects.select_for_update().get(pk=serializer.instance.pk)
            serializer.instance=old
            before=old.status
            self.write(serializer)
            if before!=old.status:Activity.objects.create(order=old,body=before+' → '+old.status)
class Quotes(Add):
    queryset=Quote.objects.all()
    serializer_class=QuoteDTO
    filterset_fields=['order','run','currency']
class Payments(Add):
    queryset=Payment.objects.all()
    serializer_class=PaymentDTO
    filterset_fields=['order','kind']
    ordering_fields=['occurred_at','amount_cny','id']
    @extend_schema(parameters=[OpenApiParameter('Idempotency-Key',str,OpenApiParameter.HEADER,
        description='同一笔付款重试使用同一个键，不同内容复用返回 409')])
    @transaction.atomic
    def create(self,request,*args,**kwargs):
        key=request.headers.get('Idempotency-Key')
        if key is None:
            return super().create(request,*args,**kwargs)
        if not re.fullmatch(r'[a-zA-Z0-9_.:-]{1,100}',key):
            raise ValidationError('无效的 Idempotency-Key')
        data=self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        payload=json.dumps(request.data,sort_keys=True,separators=(',',':'))
        digest=hashlib.sha256(payload.encode()).hexdigest()
        payment,created=Payment.objects.get_or_create(request_key=key,
            defaults=dict(data.validated_data,request_digest=digest))
        if payment.request_digest!=digest:
            return Response({'detail':'该流水请求编号已用于另一笔账目'},status=409)
        if created:
            event('payments',payment.pk)
        return Response(self.get_serializer(payment).data,status=201,headers={'Idempotency-Replayed':str(not created).lower()})

class Activities(Add):
    queryset=Activity.objects.all()
    serializer_class=ActivityDTO
    filterset_fields=['order']
class Notices(Editable):
    http_method_names=['get','post','patch','head','options']
    queryset=Notice.objects.all()
    serializer_class=NoticeDTO
    filterset_fields=['read']
    @extend_schema(request=None,responses={200:ReadCount})
    @action(detail=False,methods=['post'],url_path='read-all',filter_backends=[],pagination_class=None)
    @transaction.atomic
    def read_all(self,request):
        count=Notice.objects.filter(read=False).update(read=True,updated_at=timezone.now())
        if count:event('notices_read',0)
        return Response({'updated':count})

class Preferences(mixins.RetrieveModelMixin,mixins.UpdateModelMixin,viewsets.GenericViewSet):
    http_method_names=['get','patch','head','options']
    queryset=Config.objects.all()
    serializer_class=ConfigDTO
    @transaction.atomic
    def perform_update(self,serializer):
        serializer.instance=Config.objects.select_for_update().get(pk=serializer.instance.pk)
        from .provider import available
        p=serializer.validated_data.get('provider')
        if p and not available()[p]:raise ValidationError({'provider':'尚未配置该模型'})
        serializer.save()
        event('settings',1)
class Dashboard(APIView):
    @extend_schema(responses=Summary)
    def get(self,request):return Response(Summary(summary()).data)
class WS(APIView):
    @extend_schema(request=None,responses=Ticket)
    def post(self,request):
        session=request.auth if isinstance(request.successful_authenticator,WorkbenchAuthentication) else None
        return Response(issue_ticket(session))
class Providers(APIView):
    @extend_schema(responses=ModelState)
    def get(self,request):
        from .provider import available
        return Response(dict(provider=Config.objects.get(pk=1).provider,configured=available()))

