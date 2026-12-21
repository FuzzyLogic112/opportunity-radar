"""Local read-only business smoke test with a disposable workbench session."""
import asyncio
import json
import os
import secrets
from pathlib import Path
import django
import httpx
import websockets
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.settings')
django.setup()
from core.authentication import cache


origin='http://127.0.0.1:8876'
def socket(ticket):
    return websockets.connect('ws://127.0.0.1:8876/ws/v3/',origin=origin,subprotocols=[ticket],proxy=None)

async def denied(ticket):
    try:
        async with socket(ticket):
            raise AssertionError('unexpected ticket accepted')
    except websockets.exceptions.InvalidStatus as exc:
        assert exc.response.status_code==403

async def main():
    with httpx.Client(base_url=origin,trust_env=False,timeout=10) as c:
        assert c.get('/api/v3/dashboard/').status_code==401
        schema=c.get('/schema/?format=json').json()
        assert schema==json.loads(Path('handOff/openapi.json').read_text(encoding='utf8'))
        print('OpenAPI OK',len(schema['paths']),sum(map(len,schema['paths'].values())))
        key=secrets.token_urlsafe(32)
        cache.setex('desk:launch:'+key,60,'1')
        login=c.post('/desk/auth/token/',json={'username':'owner','password':key})
        assert login.status_code==200 and not cache.exists('desk:launch:'+key)
        c.headers['Authorization']='Bearer '+login.json()['access']
        try:
            assert c.get('/desk/auth/me/').status_code==200
            assert c.get('/desk/batches/').status_code==200
            for name in ['orders','candidates','clients','dashboard','providers','payments','activities',
                         'notifications','settings/1','runs','sources','quotes']:
                r=c.get('/api/v3/'+name+'/')
                assert r.status_code==200 and 'no-store' in r.headers['cache-control'],name
            review=c.get('/api/v3/runs/?status=review').json()['results']
            if review:
                assert c.get(f"/api/v3/runs/{review[0]['id']}/draft/").status_code==200
            print('Session OK, all business resources readable')
            active=c.post('/api/v3/ws-ticket/').json()['ticket']
            outstanding=c.post('/desk/ticket/').json()['ticket']
            async with socket(active) as ws:
                await denied(active)
                assert c.post('/desk/auth/logout/').status_code==204
                await asyncio.wait_for(ws.wait_closed(),5)
                assert ws.close_code==4401,ws.close_code
            await denied(outstanding)
            assert all(c.get(p).status_code==401 for p in ['/desk/auth/me/','/api/v3/orders/'])
            print('Logout, WS revocation and one-use tickets OK')
        finally:
            cache.delete('desk:login:'+login.json()['access'])
        c.headers['Authorization']='Token '+Path('private/api-token.txt').read_text().strip()
        assert c.get('/api/v3/orders/').status_code==200
        print('Service token OK')

if __name__=='__main__':
    asyncio.run(main())

