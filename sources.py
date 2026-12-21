"""Public listings only. All listings require human/AI review before publication."""
import re,json,os
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from concurrent.futures import ThreadPoolExecutor
from collect import Fetcher,cn,overseas,save,errors,dt,b
from extra_cn import CUSTOM as MAINLAND
from extra_global import CUSTOM as GLOBAL
from extra_east import CUSTOM as EAST
CUSTOM={**MAINLAND,**GLOBAL,**EAST}
DOMESTIC={'猪八戒','一品威客','YesPMP','珍岛威客','智城外包网','软件项目交易网',*MAINLAND,'出任務','PRO360'}
SITES={
'一品威客':('task.epwk.com/sj/o1.html',r'/\d{6,}/'),
'YesPMP':('www.yespmp.com/project/index.html',r'/project/\w+/\d+.html'),
'珍岛威客':('weike.71360.com/tasklist/',r'/tasklist/detail/\d+.html'),
'FreelanceJob':('www.freelancejob.ru',r'/vacancy/\d+'),
'Freelancermap':('www.freelancermap.com/it-projects.html',r'/project/[^/]+'),
'MQL5':('www.mql5.com/en/job',r'/en/job/\d+'),
'软件项目交易网':('www.sxsoft.com/page/project',r'/project/show/\d+'),
'智城外包网':('www.taskcity.com/projects',r'/projects/\d+'),
'Upwork':('www.upwork.com/freelance-jobs/excel/',r'/freelance-jobs/apply/'),
'Guru':('www.guru.com/d/jobs/',r'/jobs/[^/]+/\d+'),
'PeoplePerHour':('www.peopleperhour.com/freelance-jobs',r'/freelance-jobs/.+-\d{5,}'),
'Truelancer':('www.truelancer.com/freelance-jobs',r'/freelance-project/.+-\d+'),
'Twine':('www.twine.net/jobs',r'/projects/\w+-'),
'99Freelas':('www.99freelas.com.br/projects',r'/project/.*-\d+'),
'FL.ru':('www.fl.ru/projects/',r'/projects/\d+/'),
'Weblancer':('www.weblancer.net/freelance/',r'/freelance/.+-\d{6,}/'),
'DesignCrowd':('www.designcrowd.com/jobs',r'/jobs/job/\d+'),
}
ALL_SITES=['猪八戒','Freelancer',*SITES,*CUSTOM]
EXTRA_LISTS={'PeoplePerHour':['www.peopleperhour.com/freelance-photo-editing-jobs',
    'www.peopleperhour.com/freelance-excel-spreadsheet-design-jobs',
    'www.peopleperhour.com/freelance-video-editor-jobs']}
def cards(key,listing=None):
    path,pattern=SITES[key]
    url='https://'+(listing or path)
    p=Fetcher.get(url,timeout=13,retries=1)
    if p.status!=200:raise ValueError('HTTP '+str(p.status))
    out={}
    for a in p.css('a[href]'):
        u=urljoin(url,a.attrib['href']).split('?')[0].split('&SearchUrl')[0]
        if urlsplit(u).netloc!=urlsplit(url).netloc or not re.match(pattern,urlsplit(u).path):continue
        t=' '.join(a.get_all_text(separator=' ',strip=True).split())
        if not t or u in out or t.lower() in ('apply','view & apply','send quote','view project','apply now'):continue
        el=a
        desc=t
        for _ in range(7):
            el=el.parent
            if el is None:break
            if len(set(n.attrib['href'] for n in el.css('a[href]') if re.match(pattern,urlsplit(n.attrib['href']).path)))>1:break
            s=' '.join(el.get_all_text(separator=' ',strip=True).split())
            if len(s)>11000:break
            desc=s
        count=re.search(r'(\d+)\s*(?:人竞标|proposals?\b|quotes?\b|propostas\b|ответ(?:ов|а)?\b)|(?:项目竞标|Proposals|Propostas)\s*[：:]\s*(\d+)',desc,re.I)
        bid=int(count[1] or count[2]) if count else None
        hint=re.search(r'(\d{4}-\d\d-\d\d|(?:\d+|an?|less than \d+) (?:minutes?|hours?|days?) ago|yesterday|today|há \d+ horas?)',desc,re.I)
        out[u]=dict(url=u,title=t[:145],brief=desc[:4000],when=hint[0] if hint else '',bids=bid,budget='待核实')
    return list(out.values())
def fetch(k):
    try:
        if k in CUSTOM:
            rows=CUSTOM[k]()
        elif k in SITES:
            indexed={}
            for listing in [None,*EXTRA_LISTS.get(k,[])]:
                try:
                    indexed.update({r['url']:r for r in cards(k,listing)})
                except Exception as exc:
                    errors.append([listing or k,str(exc)[:120]])
            if not indexed and any(e[0]==k for e in errors):raise ValueError('主列表未读取')
            rows=list(indexed.values())
        elif k in ('猪八戒','Freelancer'):
            items=b.dedupe(cn() if k=='猪八戒' else overseas())
            rows=[dict(title=d.title,url=d.url,budget=d.budget,when=d.posted_hint,bids=int(d.tags[-1].split()[0]) if d.tags else None,brief=d.description) for d in items]
        else:raise ValueError('未知平台')
        return [dict(r,site=k) for r in rows],('已读取' if rows else '无匹配或页面变动')
    except Exception as e:return [],str(e)[:120]
if __name__=='__main__':
    sites=ALL_SITES
    allrows=[]
    report={}
    with ThreadPoolExecutor(5) as pool:
        for k,(rows,status) in zip(sites,pool.map(fetch,sites)):
            report[k]=[len(rows),status]
            allrows+=rows
    save('inbox.json',dict(time=dt.datetime.now().isoformat(timespec='seconds'),sources=report,errors=errors,rows=allrows))
    print(report,errors)



