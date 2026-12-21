import os, asyncio, re
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.settings')
from django.core.asgi import get_asgi_application
http=get_asgi_application()
from django.conf import settings
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.routing import ProtocolTypeRouter,URLRouter
from channels.security.websocket import OriginValidator
from django.urls import path
from redis.asyncio import Redis

class Events(AsyncJsonWebsocketConsumer):
    async def connect(self):
        ticket=next(iter(self.scope.get('subprotocols',[])),'')
        if not re.fullmatch('[0-9a-f]{48}',ticket):
            return await self.close(code=4401)
        async with Redis.from_url(settings.REDIS+'/2') as r:
            binding=await r.getdel('ws:'+ticket)
            if not binding:
                return await self.close(code=4401)
            self.session=binding if binding.startswith(b'desk:login:') else None
            if not self.session and binding!=b'service':
                return await self.close(code=4401)
            if self.session:
                handle=await r.get(self.session)
                if not handle:
                    return await self.close(code=4401)
                if len(handle)==32:
                    self.login_group='login.'+handle.decode()
                    await self.channel_layer.group_add(self.login_group,self.channel_name)
                ttl=await r.pttl(self.session)
                if ttl<=0:
                    return await self.close(code=4401)
                self.expiry=asyncio.get_running_loop().call_later(
                    ttl/1000,lambda:asyncio.create_task(self.close(code=4401)))
        await self.channel_layer.group_add('updates',self.channel_name)
        await self.accept(subprotocol=ticket)
    async def revoked(self,e):
        await self.close(code=4401)
    async def disconnect(self,code):
        if hasattr(self,'expiry'):
            self.expiry.cancel()
        if hasattr(self,'login_group'):
            await self.channel_layer.group_discard(self.login_group,self.channel_name)
        await self.channel_layer.group_discard('updates',self.channel_name)
    async def change(self,e):
        if self.session:
            async with Redis.from_url(settings.REDIS+'/2') as r:
                if not await r.exists(self.session):
                    return await self.close(code=4401)
        await self.send_json(dict(kind=e['kind'],id=e['id']))
application=ProtocolTypeRouter({'http':http,'websocket':OriginValidator(URLRouter([path('ws/v3/',Events.as_asgi())]),settings.CORS_ALLOWED_ORIGINS)})

