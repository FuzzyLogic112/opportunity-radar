import httpx,json,asyncio,websockets
from pathlib import Path
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
import os,django
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.settings')
django.setup()
host='http://127.0.0.1:8876'
base=host+'/api/v3/'
assert httpx.get(base+'orders/',trust_env=False).status_code==401
c=httpx.Client(base_url=base,headers={'Authorization':'Token '+Path('private/api-token.txt').read_text()},trust_env=False)
for name in ['orders/','orders/?max_bids=10&market=cn','candidates/','clients/','dashboard/','providers/','payments/','activities/','notifications/','settings/1/','runs/','sources/','quotes/']:
    r=c.get(name)
    print(name,r.status_code,r.json().get('count','-') if r.status_code==200 else 'Error')
    assert r.status_code==200
async def ws():
    token=c.post('ws-ticket/').json()['ticket']
    async with websockets.connect('ws://127.0.0.1:8876/ws/v3/',subprotocols=[token],origin='http://localhost:3000',proxy=None) as w:
        await asyncio.sleep(12)
        await get_channel_layer().group_send('updates',dict(type='change',kind='test',id=1))
        print('WS',await asyncio.wait_for(w.recv(),5))
asyncio.run(ws())


