import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from django.test import SimpleTestCase
from scrapling import Selector
import sources
from extra_east import parse
from extra_global import _workana_rows
from verify_details import hosts, read_page, check_snapshot, load_result, now

class Details(SimpleTestCase):
    def test_each_url_including_high_and_unknown_is_checked(self):
        rows=[dict(id=i,url=f'https://www.workana.com/job/{i}',site='Workana',bids=n)
              for i,n in enumerate((0,49,None),1)]
        def fake(url,allowed):
            return dict(url=url,body='request',state='received',status=200,checked=now())
        with TemporaryDirectory() as folder, patch('verify_details.read_page',side_effect=fake) as get, patch('verify_details.time.sleep'):
            self.assertEqual(check_snapshot(rows,folder),{'received':3})
            self.assertEqual(get.call_count,3)
            self.assertEqual(load_result(folder,1,rows[0]['url'])['state'],'received')
            with self.assertRaises(ValueError):load_result(folder,1,rows[1]['url'])
            f=Path(folder)/'1.json'
            d=json.loads(f.read_text(encoding='utf8'))
            d['checked']='2000-01-01'
            f.write_text(json.dumps(d),encoding='utf8')
            with self.assertRaises(ValueError):load_result(folder,1,rows[0]['url'])

    def test_external_redirect_and_login(self):
        with patch('verify_details.Fetcher.get') as get:
            get.return_value.status=302
            get.return_value.headers={'location':'/login'}
            self.assertEqual(read_page('https://www.taskcity.com/projects/2', hosts())['state'],'login')
            get.return_value.headers={'Location':'https://not-a-source.invalid/go'}
            self.assertEqual(read_page('https://www.taskcity.com/projects/3', hosts())['state'],'external_redirect')
            self.assertEqual(get.call_count,2)

    def test_counters_not_views(self):
        fixture=Selector('<li><a href="/cases/TK1000">寫作</a> $500 4人提案中 230 我要提案</li>')
        self.assertEqual(next(parse('出任務',fixture))['bids'],4)
        item=dict(title="test",description="one page",showCta=True,slug='test',totalBids='Bids: 0')
        def jobs():
            return list(_workana_rows(":results-initials='"+json.dumps({'results':[item]})+"'"))
        self.assertEqual(jobs()[0]['bids'],0)
        item['totalBids']='unknown'
        self.assertIsNone(jobs()[0]['bids'])
        item['isInvite']=True
        self.assertEqual(jobs(),[])

    def test_unique_sources(self):
        self.assertEqual(len(set(sources.ALL_SITES)),len(sources.ALL_SITES))
        self.assertTrue(set(sources.CUSTOM).issubset(set(sources.ALL_SITES)))
        self.assertEqual(sources.fetch('未知')[0],[])

