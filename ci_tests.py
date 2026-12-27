"""Exercise the desk API without external services or a live database."""
import os

import django
import fakeredis
from django.conf import settings
from django.test.runner import DiscoverRunner

os.environ.update(
    DJANGO_SETTINGS_MODULE="backend.settings",
    SECRET_KEY="isolated-test-only",
    POSTGRES_PASSWORD="unused",
    REDIS_PASSWORD="unused",
)
settings.DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
settings.CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
django.setup()

from core import authentication, desk

authentication.cache = desk.cache = fakeredis.FakeRedis()
runner = DiscoverRunner(verbosity=2, interactive=False)
raise SystemExit(bool(runner.run_tests(["core.test_desk", "core.test_verification"])))
