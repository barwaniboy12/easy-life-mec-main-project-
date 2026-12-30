# Isolated functional tests only. The normal settings still use PostgreSQL.
import os

os.environ.setdefault("DB_PASSWORD", "test-only")
os.environ.setdefault("DJANGO_SECRET_KEY", "only-used-in-isolated-tests-not-production")
from .settings import *

DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
