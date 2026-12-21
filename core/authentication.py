"""One owner session for the workbench and business API. No token exchange."""
import re
import secrets
from django.conf import settings
from django.contrib.auth import get_user_model
from redis import Redis
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed

cache = Redis.from_url(settings.REDIS + '/2')
SESSION_TTL = 12 * 3600

def owner():
    return get_user_model().objects.filter(username='owner', is_active=True).first()

class WorkbenchAuthentication(TokenAuthentication):
    keyword = 'Bearer'

    def authenticate_credentials(self, key):
        if re.fullmatch('[a-f0-9]{64}', key) and cache.exists('desk:login:' + key):
            user = owner()
            if user:
                return user, key
        raise AuthenticationFailed('登录已失效，请重新登录')

def issue_ticket(session=None):
    key = secrets.token_hex(24)
    # This opaque ticket is consumed exactly once by ASGI, never placed in a URL.
    cache.setex('ws:' + key, 45, 'desk:login:' + session if session else 'service')
    return {'ticket': key}

def private_responses(get_response):
    def middleware(request):
        response = get_response(request)
        if request.path.startswith(('/desk/', '/api/v3/')):
            response['Cache-Control'] = 'private, no-store'
        return response
    return middleware

