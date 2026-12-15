from django.urls import path

from .views import (
    DocumentDetailView,
    DocumentImportView,
    DocumentListCreateView,
    ShareDetailView,
    ShareListCreateView,
)

urlpatterns = [
    path("", DocumentListCreateView.as_view(), name="document-list"),
    path("import/", DocumentImportView.as_view(), name="document-import"),
    path("<int:pk>/", DocumentDetailView.as_view(), name="document-detail"),
    path("<int:pk>/shares/", ShareListCreateView.as_view(), name="share-list"),
    path("<int:pk>/shares/<int:share_id>/", ShareDetailView.as_view(), name="share-detail"),
]
