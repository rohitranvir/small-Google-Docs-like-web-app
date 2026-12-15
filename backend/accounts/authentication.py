from rest_framework.authentication import SessionAuthentication


class SessionAuthentication401(SessionAuthentication):
    """
    Django session auth, with CSRF enforced for logged-in users (inherited).

    DRF only answers 401 when the authenticator supplies a WWW-Authenticate
    value; the stock class doesn't, so anonymous requests would get a 403.
    """

    def authenticate_header(self, request):
        return "Session"
