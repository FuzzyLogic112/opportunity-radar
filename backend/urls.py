from django.urls import path,include
from rest_framework.routers import SimpleRouter
from drf_spectacular.views import SpectacularAPIView,SpectacularSwaggerView
from core.api import *
router=SimpleRouter()
for k,cls in {'clients':ClientView,'orders':Orders,'quotes':Quotes,'activities':Activities,'payments':Payments,'sources':Sources,'runs':Runs,'candidates':Candidates,'notifications':Notices,'settings':Preferences}.items():
    router.register(k,cls,basename=k)
urlpatterns=[path('api/v3/',include(router.urls)),path('api/v3/dashboard/',Dashboard.as_view()),path('api/v3/ws-ticket/',WS.as_view()),path('api/v3/providers/',Providers.as_view()),path('schema/',SpectacularAPIView.as_view(),name='schema'),path('docs/',SpectacularSwaggerView.as_view(url_name='schema'))]

from django.urls import re_path
from core import desk
urlpatterns += [
    path('',desk.web),
    re_path(r'^(?P<path>assets/[a-zA-Z0-9_.-]+)$',desk.web),
    path('desk/<path:path>/',desk.desk),
]
