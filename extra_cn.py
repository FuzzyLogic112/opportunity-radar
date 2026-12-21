"""Mainland listing adapters. A listing alone does not establish funding or eligibility."""
import datetime as dt
import re
from urllib.parse import urljoin

from scrapling.fetchers import Fetcher


def _cards(url, selector, pattern):
    page = Fetcher.get(url, timeout=13, retries=1)
    if page.status != 200:
        raise ValueError(f'HTTP {page.status}')
    seen = set()
    for card in page.css(selector):
        for link in ([card] if 'href' in card.attrib else card.css('a[href]')):
            href = link.attrib['href']
            if re.fullmatch(pattern, href) and href not in seen:
                seen.add(href)
                yield card, link, urljoin(url, href), _text(card)
                break


def _text(node):
    return ' '.join(node.get_all_text(separator=' ', strip=True).split())


def _field(pattern, body, default=''):
    match = re.search(pattern, body)
    return match[1] if match else default


def _row(url, title, brief, when, budget, count=''):
    return dict(url=url, title=title[:145], brief=brief[:4000], when=when,
                budget=budget or '待核实', bids=int(count) if count.isdigit() else None)


def eventwang():
    rows = []
    for card, link, url, body in _cards('https://www.eventwang.cn/Witkey/needList',
                                      '.list_cont_new', r'/Witkey/needDetail/need_id/\d+'):
        title, status, rest = _text(link).partition(' 招募中 ')
        due = _field(r'(\d{4}-\d\d-\d\d) 交稿', rest)
        if not status or not title or due < dt.date.today().isoformat():
            continue
        budget = _field(r'交稿 (.+)$', rest)
        when = _field(r'(\d+分钟前|\d+小时前|昨天|前天|\d{4}-\d\d-\d\d \d\d:\d\d)发布', body)
        # The first icon is views. Only the second (报名) is a bid count.
        bids = _field(r'\ue70e\s*(\d+)', body)
        rows.append(_row(url, title, _text(link), when, budget, bids))
    return rows


def proginn():
    rows = []
    for card, link, url, body in _cards('https://job.proginn.com/', 'a.cell[href]',
                                      r'/d/[a-zA-Z0-9]+'):
        if '已经谈好费用' in body or not link.css('.workDesc'):
            continue
        role = _text(link.css('.topArea .left')[0])
        budget = _text(link.css('.topArea .right')[0])
        desc = _text(link.css('.workDesc')[0])
        when = _field(r'(\d+月\d+日)$', body)
        rows.append(_row(url, role + ' ' + desc[:52], body, when, budget))
    return rows


def shixian():
    rows = []
    url = 'https://cdn.shixian.com/job/all?pay_type=project_mode&sort_arrow=down'
    for card, link, href, body in _cards(url, '.job-list .job', r'/jobs/\d+'):
        when = _field(r'(\d+\s*(?:分钟|小时|天)前)发布', body)
        if not when or '投递职位' not in body or '远程兼职' not in body:
            continue
        title = _text(link.css('.title')[0]).removesuffix(' 远程兼职')
        rows.append(_row(href, title, body, when, _field(r'预算：\s*(\S+)', body),
                         _field(r'已有\s*(\d+)\s*人投递', body)))
    return rows


CUSTOM = {'活动汪': eventwang, '程序员客栈': proginn, '实现网': shixian}
