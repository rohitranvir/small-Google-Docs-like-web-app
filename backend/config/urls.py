from django.contrib import admin
from django.urls import include, path, re_path

from .spa import spa

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/documents/", include("documents.urls")),
    # Everything else is a React page. Unknown API and static URLs stay 404s.
    re_path(r"^(?!(?:api|admin|static)(?:/|$))", spa),
]

handler400 = "config.api_errors.handler400"
handler404 = "config.api_errors.handler404"
handler500 = "config.api_errors.handler500"
