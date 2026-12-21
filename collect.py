import os,json,time,re,datetime as dt
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from scrapling.fetchers import Fetcher
import radar_base as b

today=dt.date.today()
errors=[]
def save(name,x):
    p=Path(name)
    tmp=p.with_suffix('.tmp')
    tmp.write_text(json.dumps(x,ensure_ascii=False,indent=1),encoding='utf8')
    tmp.replace(p)
def overseas():
    rows=[]
    for term in ['excel','automation','powerpoint','product images','video editing','wordpress','google sheets','subtitles','photo editing','translation','pdf','audio editing']:
        try:
            src=b.Source(term,'Freelancer','freelancer_api',b.SOURCES[0].url,query=term)
            for d in b.fetch_freelancer(src,30):
                if not 0<=time.time()-int(d.posted_hint)<72*3600: continue
                d.posted_hint=dt.datetime.fromtimestamp(int(d.posted_hint)).strftime('%m-%d %H:%M')
                d.tags=[x for x in d.tags if x.endswith(' bids')]
                if re.search(r'excel|sheet|dashboard|pdf|automati|powerpoint|presentation|product|retouch|image|photoshop|video|wordpres|fix|css|script|macro|translat|caption|subtitle|photo|audio|reels?',d.title,re.I):
                    rows.append(d)
        except Exception as e: errors.append([term,str(e)[:150]])
    return rows
def cn():
    today=dt.date.today()
    root='https://m.zbj.com/xq/'
    seeds=['EmVxcDhIJjfO24OQ','xgeRSxN0of7E2yj9','kQJ9gTKaThxYnvr8','KTqa6gFgQQgEP3hM','W6fEkJVankqHP4Wu']
    seeds+=['o44Ksa8BXDKpOer4','WSHEbsZUcqohVrLk','O6FUTcNNHU7ddh3o','2V4z0xsJYJxsRDgo','mpP1nIyIp0ikqlta']
    pages={root+k+'.html':'' for k in seeds}
    if Path('extra.txt').exists():
        pages.update({x.strip():'' for x in Path('extra.txt').read_text(encoding='utf8').splitlines() if re.fullmatch(r'https://m\.zbj\.com/xq/\w+\.html',x.strip())})
    pending=list(pages)
    rows=[]
    for url in pending:
        try:
            p=Fetcher.get(url,timeout=9,retries=1)
            if p.status!=200: raise ValueError(p.status)
            if not pages[url]:
                for a in p.css('a[href*="/xq/"]'):
                    link=a.attrib['href']
                    hint=re.search(r'(\d+)(分钟|小时|天)前发布',a.get_all_text())
                    if link.startswith(root) and hint and (hint[2]!='天' or int(hint[1])<=3):
                        if link not in pages: pending.append(link)
                        pages[link]=hint[0]
            s=' '.join(p.get_all_text(separator=' ',strip=True).split())
            m=re.search(r'需求标题 (.+?) 预算金额 (.+?) 需求描述 (.+?) 允许参与人才数量 (\S+)',s)
            if not m or '我能做此任务' not in s or '招标' not in s: continue
            deadline=re.search(r'期望完成日期 (\S+)',s)
            due=deadline[1] if deadline else '-'
            if re.fullmatch(r'\d{4}-\d\d-\d\d',due) and due<str(today): continue
            bids=re.search(r'服务商（(\d+)）',s)
            if bids and m[4].isdigit() and int(bids[1])>=int(m[4]):continue
            hint=pages[url]
            if not hint and not (str(today)<=due<=str(today+dt.timedelta(days=14))): continue
            rows.append(b.Deal(m[1],'猪八戒',url,m[2],m[3]+' '+s.split('工作反馈要求')[-1].split('我能做此任务')[0][:95],posted_hint=hint,tags=[bids[1]+' bids'] if bids else []))
        except Exception as e: errors.append([url,str(e)[:120]])
    return rows
if __name__=='__main__':
    with ThreadPoolExecutor(2) as ex:
        a,c=ex.submit(overseas),ex.submit(cn)
        rows=b.dedupe(c.result()+a.result())
    seen=json.loads(Path('seen.json').read_text('utf8')) if Path('seen.json').exists() else {}
    data=[dict(title=d.title,url=d.url,budget=d.budget,when=d.posted_hint,bids=int(d.tags[-1].split()[0]) if d.tags else None,brief=d.description,seen=seen.get(d.url)) for d in rows]
    save('candidates.json',dict(time=dt.datetime.now().isoformat(timespec='minutes'),errors=errors,rows=data))
    print(len(data),errors)


