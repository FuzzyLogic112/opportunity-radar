"""Public, read-only detail checks. Never follow links found in the page body."""
import json, re, time, logging
from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit, urljoin
from scrapling.fetchers import Fetcher

TZ = timezone(timedelta(hours=8))
def now():
    return datetime.now(TZ).isoformat(timespec="seconds")

def read_page(url, allowed):
    result = dict(url=url, status=0, checked=now(), body="", state="request_error")
    try:
        current = url
        for _ in range(3):
            parts = urlsplit(current)
            if parts.scheme != 'https' or parts.netloc not in allowed or parts.username:
                result["state"] = "external_redirect"
                break
            page=Fetcher.get(current,timeout=12,retries=1,follow_redirects=False)
            result.update(status=page.status,checked=now())
            if 300 <= page.status < 400:
                location=next((v for k,v in page.headers.items() if k.lower()=='location'), '')
                current=urljoin(current,location)
                result.update(state='redirect',redirect=urlsplit(current).path[:160])
                if re.search(r'(login|sign[_-]?in|auth/|passport|sessions/new)',current,re.I):
                    result["state"]="login"
                    break
                if not location:break
                continue
            if page.status!=200:
                result['state']='http_'+str(page.status)
                break
            body=' '.join(page.get_all_text(separator=' ',strip=True).split())
            if parts.netloc=='kwork.ru':
                html=page.body.decode('utf8','replace')
                start=re.search(r'"wantData"\s*:\s*',html)
                if start:
                    obj,_=json.JSONDecoder().raw_decode(html,start.end())
                    if isinstance(obj,dict) and parts.path==f"/projects/{obj.get('id')}/view":
                        meta={key:obj.get(key) for key in ('id','status','name','description',
                            'isWantActive','isWantArchive','altStatusHint','date_expire','kwork_count','priceLimit')}
                        body=json.dumps(meta,ensure_ascii=False)
                        result['structured']=True
            state='received'
            if re.search(r'just a moment\.\.\.|verify you are human|access denied|captcha challenge|human verification|请输入验证码|浏览器安全验证',body[:400],re.I):
                state='challenge'
            elif len(body)<100:state='thin'
            result.update(body=body[:30000],state=state)
            break
    except Exception as exc:
        result.update(error=type(exc).__name__,checked=now())
    return result

def run_checks(rows,folder,allowed,resume=True):
    folder=Path(folder)
    folder.mkdir(parents=True,exist_ok=True)
    groups=defaultdict(list)
    for row in rows:
        if type(row['id']) is not int:raise ValueError('Invalid id')
        groups[urlsplit(row["url"]).netloc].append(row)
    def group(group_rows):
        counts=Counter()
        for row in group_rows:
            dest=folder/(str(row['id'])+'.json')
            if resume and dest.is_file():
                prev=json.loads(dest.read_text(encoding='utf8'))
                if prev['url']==row['url'] and prev.get('state')=='received':
                    counts['cached']+=1
                    continue
            start=time.monotonic()
            record=read_page(row['url'],allowed)
            if record["state"]=="received" and row['site']=='Kwork' and not record.get('structured'):
                record["state"]="thin"
            record.update(id=row['id'],site=row['site'])
            tmp=dest.with_suffix('.part')
            tmp.write_text(json.dumps(record,ensure_ascii=False),encoding='utf8')
            tmp.replace(dest)
            counts[record['state']]+=1
            time.sleep(max(.25,1.15-(time.monotonic()-start)))
            if record['status']==429:time.sleep(12)
        return counts
    with ThreadPoolExecutor(max_workers=8) as pool:
        return sum(pool.map(group,sorted(groups.values(),key=len,reverse=True)),Counter())

def hosts():
    from sources import SITES
    return {path.split('/')[0] for path,_ in SITES.values()} | {
        'm.zbj.com','www.freelancer.com','www.eventwang.cn','job.proginn.com',
        'cdn.shixian.com','www.shixian.com','shixian.com','www.workana.com',
        'kwork.ru','freelance.ua','coconala.com','www.pro360.com.tw','www.tasker.com.tw'}

def check_snapshot(rows, folder):
    """Bind a detail response to each canonical candidate; never rely on a stale file."""
    counts=run_checks(rows,folder,hosts(),resume=False)
    if sum(counts.values())!=len(rows):raise ValueError('核验数与候选数不符')
    for row in rows:
        detail=load_result(folder,row['id'],row['url'])
        row['detail']={k:detail[k] for k in ('status','state','checked')}
    return dict(counts)

def load_result(folder,pk,url):
    detail=json.loads((Path(folder)/f'{pk}.json').read_text(encoding='utf8'))
    if detail['id']!=pk or detail['url']!=url or detail['checked'][:10]!=now()[:10]:
        raise ValueError('核验记录与候选或日期不符，请重新导出')
    return detail

