from django.http import HttpResponse
from django.shortcuts import render
from django.template import TemplateDoesNotExist
from django.views.decorators.cache import never_cache


@never_cache  # it names the current JS and CSS files, so it must always be fresh
def spa(request):
    """Serve the React app for any page URL, so refreshing /documents/5 works."""
    try:
        return render(request, "index.html")
    except TemplateDoesNotExist:
        return HttpResponse(
            "The frontend isn't built. In development, open http://localhost:5173 instead.",
            status=503,
            content_type="text/plain",
        )
