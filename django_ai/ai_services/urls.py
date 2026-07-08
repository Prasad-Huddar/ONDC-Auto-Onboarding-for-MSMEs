from django.urls import path
from . import views

app_name = 'ai_services'

urlpatterns = [
    # Health check
    path('health', views.health_check, name='health_check'),
    
    # Object Detection
    path('detect-objects', views.detect_objects, name='detect_objects'),
    
    # OCR
    path('extract-text', views.extract_text, name='extract_text'),
    
    # Document Analysis
    path('analyze-document', views.analyze_document, name='analyze_document'),
    
    # Taxonomy Classification
    path('classify-taxonomy', views.classify_taxonomy, name='classify_taxonomy'),
]