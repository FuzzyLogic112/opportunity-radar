"""Public project cards with on-page bid counters, where disclosed."""
from urllib.parse import urljoin
import re
from scrapling.fetchers import Fetcher

def plain(tag):
    return ' '.join(tag.get_all_text(separator=' ',strip=True).split())

def parse(name, page):
    if name=='Coconala':
        for card in page.css('.c-searchItem'):
            a=card.css('.c-itemInfo_title a[href]')
            if not a:continue
            text=plain(card)
            u=urljoin('https://coconala.com',a[0].attrib['href']).split('?')[0]
            if not re.fullmatch('https://coconala[.]com/requests/[0-9]+',u) or '募集終了' in text:continue
            n=re.search(r'応募者数\s*(\d+)',text)
            budget=re.search(r'予算 (.{1,45}?) 応募者数',text)
            posted=re.search(r'投稿日時：\s*(\S+)',text)
            yield dict(title=plain(a[0])[:145],url=u,brief=text[:4000],budget=budget[1] if budget else '待核实',when=posted[1] if posted else '',bids=int(n[1]) if n else None)
    elif name=='出任務':
        for a in page.css('a[href*="/cases/"]'):
            u=urljoin('https://www.tasker.com.tw',a.attrib['href']).split('?')[0]
            if not re.fullmatch('https://www[.]tasker[.]com[.]tw/cases/TK[A-Z0-9]+',u):continue
            card=a
            for _ in range(7):
                if card.tag=='li' or card.parent is None:break
                card=card.parent
            text=plain(card)
            if not plain(a) or len(text)>6000:continue
            n=re.search(r'(\d+)\s*人提案中',text)
            budget=re.search(r'\$[\d,]+(?:\s*[-~至]\s*\$?[\d,]+)?',text)
            posted=re.search(r'(\d+\s*(?:分鐘|小時|天)(?:前)?|昨天)',text)
            yield dict(title=plain(a)[:145],url=u,brief=text[:4000],budget='TWD '+budget[0] if budget else '待核实',when=posted[0] if posted else '',bids=int(n[1]) if n else None)
    elif name=='PRO360':
        for card in page.css('section.div_request_card'):
            a=card.css('a[href*="/case/request/"]')
            if not a:continue
            u=urljoin('https://www.pro360.com.tw',a[0].attrib['href']).split('?')[0]
            if not re.fullmatch('https://www[.]pro360[.]com[.]tw/case/request/[0-9]+',u):continue
            text=plain(card)
            budget=re.search(r'客戶預算：(.{1,20}?\$+)',text)
            posted=re.search(r'\d+\s*(?:分鐘|小時|天)前',text)
            yield dict(title=text.split(' ')[0]+' · '+u.split('/')[-1],url=u,brief=text[:4000],budget=budget[1] if budget else '待核实',when=posted[0] if posted else '',bids=None)

def items(name, urls):
    unique={}
    for u in urls:
        page=Fetcher.get(u,retries=1,timeout=12)
        if page.status!=200:raise ValueError('HTTP '+str(page.status))
        unique.update({x['url']:x for x in parse(name,page)})
    return list(unique.values())

CUSTOM={
    '出任務':lambda:items('出任務',['https://www.tasker.com.tw/case/list']),
    'PRO360':lambda:items('PRO360',['https://www.pro360.com.tw/case/subgenre/'+t for t in ('graphic_design','edit_translation')]),
    'Coconala':lambda:items('Coconala',['https://coconala.com/requests']),
}

