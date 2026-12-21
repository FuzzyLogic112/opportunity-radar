from pathlib import Path
import os
from dotenv import load_dotenv
from celery.schedules import crontab
BASE=Path(__file__).resolve().parent.parent
load_dotenv(BASE/'.env')
SECRET_KEY=os.environ['SECRET_KEY']
DEBUG=False
ALLOWED_HOSTS=['localhost','127.0.0.1','testserver']
CORS_ALLOWED_ORIGINS=['http://'+h+':'+p for h in ['localhost','127.0.0.1'] for p in ['3000','5173','4173','8876']]
INSTALLED_APPS=['django.contrib.auth','django.contrib.contenttypes','rest_framework','rest_framework.authtoken','django_filters','corsheaders','drf_spectacular','core']
MIDDLEWARE=['django.middleware.security.SecurityMiddleware','core.authentication.private_responses','corsheaders.middleware.CorsMiddleware','django.middleware.common.CommonMiddleware']
ROOT_URLCONF='backend.urls'
ASGI_APPLICATION='backend.asgi.application'
TIME_ZONE='Asia/Shanghai'
USE_TZ=True
DEFAULT_AUTO_FIELD='django.db.models.BigAutoField'
DATABASES={'default':dict(ENGINE='django.db.backends.postgresql',HOST=os.getenv('PGHOST','127.0.0.1'),PORT=os.getenv('PGPORT','15436'),USER='radar',PASSWORD=os.environ['POSTGRES_PASSWORD'],NAME='radar')}
REDIS='redis://:'+os.environ['REDIS_PASSWORD']+'@'+os.getenv('REDIS_HOST','127.0.0.1:16381')
CELERY_BROKER_URL=REDIS+'/0'
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP=True
CELERY_TASK_IGNORE_RESULT=True
CELERY_TIMEZONE=TIME_ZONE
CELERY_BEAT_SCHEDULE={'morning':{'task':'core.tasks.morning','schedule':crontab(hour=8,minute=45)},'followups':{'task':'core.tasks.reminders','schedule':120}}
CHANNEL_LAYERS={'default':{'BACKEND':'channels_redis.core.RedisChannelLayer','CONFIG':{'hosts':[{'address':REDIS+'/1','socket_timeout':20}]}}}
TEMPLATES=[dict(BACKEND='django.template.backends.django.DjangoTemplates',APP_DIRS=True)]
REST_FRAMEWORK=dict(DEFAULT_PERMISSION_CLASSES=['rest_framework.permissions.IsAuthenticated'],DEFAULT_AUTHENTICATION_CLASSES=['core.authentication.WorkbenchAuthentication','rest_framework.authentication.TokenAuthentication'],DEFAULT_RENDERER_CLASSES=['rest_framework.renderers.JSONRenderer'],DEFAULT_SCHEMA_CLASS='drf_spectacular.openapi.AutoSchema',DEFAULT_PAGINATION_CLASS='rest_framework.pagination.PageNumberPagination',PAGE_SIZE=30,DEFAULT_FILTER_BACKENDS=['django_filters.rest_framework.DjangoFilterBackend','rest_framework.filters.SearchFilter','rest_framework.filters.OrderingFilter'])
SPECTACULAR_SETTINGS={'TITLE':'商机雷达','VERSION':'3.1.0','SERVE_INCLUDE_SCHEMA':False,'COMPONENT_SPLIT_REQUEST':True}
from corsheaders.defaults import default_headers
CORS_ALLOW_HEADERS = (*default_headers, 'idempotency-key')




