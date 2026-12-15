"""
One error format for the whole API:

    {"error": {"code": "not_found", "message": "Not found.", "details": {...}}}

Status codes:
    401 not logged in / bad credentials
    403 logged in but not allowed (or CSRF failure)
    400 malformed request, 413 request too large
    404 missing OR not visible to you (same body either way, so IDs don't leak)
    422 validation failed (DRF's default is 400; we use 422 for invalid input)
"""
from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse
from django.views import defaults
from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler as drf_exception_handler

STATUS_CODES = {
    400: "bad_request",
    401: "not_authenticated",
    403: "permission_denied",
    404: "not_found",
    405: "method_not_allowed",
    415: "unsupported_media_type",
    429: "throttled",
}


def error_body(code, message, details=None):
    body = {"error": {"code": code, "message": message}}
    if details:
        body["error"]["details"] = details
    return body


def api_exception_handler(exc, context):
    """DRF exception handler. Unexpected errors (None) fall through to a 500."""
    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, ValidationError):
        response.status_code = 422
        response.data = error_body("validation_error", "Invalid input.", response.data)
        return response

    status = response.status_code
    if status == 404:
        # Fixed message: never reveal whether the object exists.
        message = "Not found."
    elif isinstance(response.data, dict) and "detail" in response.data:
        message = str(response.data["detail"])
    else:
        message = "Request failed."
    response.data = error_body(STATUS_CODES.get(status, "error"), message)
    return response


# Django-level handlers (malformed request, unknown URL, unhandled crash) so /api/* is always JSON.
def handler400(request, exception):
    if request.path.startswith("/api/"):
        if isinstance(exception, RequestDataTooBig):
            return JsonResponse(error_body("too_large", "The request is too large."), status=413)
        return JsonResponse(error_body("bad_request", "Bad request."), status=400)
    return defaults.bad_request(request, exception)


def handler404(request, exception):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("not_found", "Not found."), status=404)
    return defaults.page_not_found(request, exception)


def handler500(request):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("server_error", "Internal server error."), status=500)
    return defaults.server_error(request)
