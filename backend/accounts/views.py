"""
Session login for the React app.

CSRF flow:
  1. The app calls GET /api/auth/me on load. Even when that returns 401, the
     response sets the `csrftoken` cookie.
  2. The app sends that value as the `X-CSRFToken` header on every
     POST/PATCH/DELETE, including login.
  3. Django rotates the token at login, so read the cookie fresh each time.
"""
from django.contrib.auth import authenticate, login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import SessionAuthentication401
from .serializers import LoginSerializer, RegisterSerializer, UserSerializer


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # DRF skips CSRF checks for anonymous requests, so check explicitly
        # to prevent login CSRF.
        SessionAuthentication401().enforce_csrf(request)

        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Usernames are the lowercased email address (see seed_demo).
        user = authenticate(
            request,
            username=serializer.validated_data["email"].lower(),
            password=serializer.validated_data["password"],
        )
        if user is None:
            raise AuthenticationFailed("Invalid email or password.")

        login(request, user)
        return Response(UserSerializer(user).data)


class RegisterView(APIView):
    """Create an account and log straight in. Emails are not verified."""

    permission_classes = [AllowAny]

    def post(self, request):
        SessionAuthentication401().enforce_csrf(request)  # see LoginView
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        login(request, user)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class MeView(APIView):
    """The current user, or 401. Always sets the CSRF cookie."""

    def get(self, request):
        return Response(UserSerializer(request.user).data)
