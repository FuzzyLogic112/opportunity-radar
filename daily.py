import sys,os,json,time
from pathlib import Path
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.settings')
import django
django.setup()
from core.models import *
from core.tasks import enqueue
from core.serializers import Review
from core.service import publish
from verify_details import check_snapshot,load_result
path=Path('private')
def check_folder(run):
    return path/'details'/f'{timezone.localdate()}-{run.pk}'

def export():
    if not Config.objects.get(pk=1).scheduled:
        print('DISABLED')
        return
    run=enqueue('daily-'+str(timezone.localdate()))
    if run is None:
        print('DISABLED')
        return
    for _ in range(120):
        run.refresh_from_db()
        if run.status not in ('queued','collecting'):break
        time.sleep(2)
    if run.status!='review':
        print('No publish',run.pk,run.status,run.errors)
        return
    if ReviewDraft.objects.filter(run=run).exists():
        print('Manual draft, skipping',run.pk)
        return
    known=dict(Order.objects.values_list('url','status'))
    rows=[dict(id=c.pk,site=c.source.name,url=c.url,title=c.title,brief=c.brief,budget=c.budget,bids=c.bids,when=c.posted,previous=known.get(c.url)) for c in run.candidate_set.select_related('source')]
    folder=check_folder(run)
    print('Checking',run.pk,len(rows),flush=True)
    counts=check_snapshot(rows,folder)
    run.refresh_from_db()
    if run.status!='review' or ReviewDraft.objects.filter(run=run).exists() or not Config.objects.get(pk=1).scheduled:
        print('Review changed, skipping',run.pk)
        return
    snapshot=dict(run=run.pk,key=run.key,errors=run.errors,sources=run.sources,rows=rows,
                  details=folder.as_posix(),counts=counts)
    tmp=path/'daily.tmp'
    tmp.write_text(json.dumps(snapshot,ensure_ascii=False),encoding='utf8')
    tmp.replace(path/'daily.json')
    print('Ready',run.pk,run.key,len(rows),counts)
def approve():
    data=json.loads((path/'approved.json').read_text(encoding='utf-8-sig'))
    run=Run.objects.get(pk=data['run'],key='daily-'+str(timezone.localdate()),status='review')
    body=Review(data=data)
    if not body.is_valid():raise ValueError(body.errors)
    if not Config.objects.get(pk=1).scheduled:
        raise ValueError('定时任务已关闭')
    items=body.validated_data['items']
    if Order.objects.filter(url__in=[x['url'] for x in items]).exists():
        raise ValueError('每日新增名单中存在已处理订单，先移除再提交')
    if any(not row['open'] for row in items):
        raise ValueError('每日入选订单必须先核验可投状态')
    snapshot=json.loads((path/'daily.json').read_text(encoding='utf8'))
    rows=list(run.candidate_set.values_list('id','url'))
    if (snapshot.get('run')!=run.id or snapshot.get('key')!=run.key or
            {r['id']:r['url'] for r in snapshot['rows']}!=dict(rows)):
        raise ValueError('请重新导出并核验全部候选')
    verified=set()
    for pk,url in rows:
        result=load_result(check_folder(run),pk,url)
        if result['state']=='received' and result['status']==200 and result['body']:
            verified.add((pk,url))
    if not verified or any((x['candidate'],x['url']) not in verified for x in items):
        raise ValueError('入选项目缺少当天原始详情或本批全部未核实')
    publish(run.id,items,revision=0)
    print('Published',run.id,len(body.validated_data['items']))
if __name__=='__main__':
    {'export':export,'publish':approve}[sys.argv[1]]()

