"""
WSGI config for ONDC AI Service project.
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ondc_ai.settings')

application = get_wsgi_application()