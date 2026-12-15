"""Sign-up tests. Run with: python manage.py test"""
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase

URL = "/api/auth/register"
GOOD = {"name": "Dana Lee", "email": "Dana@Test.com", "password": "quiet-river-42"}


class RegisterTests(APITestCase):
    def test_sign_up_logs_in_and_login_works_afterwards(self):
        response = self.client.post(URL, GOOD, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(set(response.json()), {"id", "email", "name"})  # no password
        self.assertEqual(self.client.get("/api/auth/me").json()["email"], "dana@test.com")
        self.assertEqual(
            self.client.get("/api/documents/").json(), {"owned": [], "shared": []}
        )

        credentials = {"email": GOOD["email"], "password": GOOD["password"]}
        response = APIClient().post("/api/auth/login", credentials, format="json")
        self.assertEqual(response.status_code, 200)

    def test_invalid_sign_ups(self):
        get_user_model().objects.create_user("taken@test.com", "taken@test.com", "pw")
        cases = [
            ("email", {"email": "TAKEN@test.com"}, "already exists"),
            ("email", {"email": "nope"}, "valid email"),
            ("name", {"name": "   "}, "blank"),
            ("password", {"password": "short1"}, "too short"),
            ("password", {"password": "password123"}, "too common"),
            ("password", {"password": "dana@test.com"}, "too similar"),
        ]
        for field, change, message in cases:
            with self.subTest(change=change):
                response = self.client.post(URL, {**GOOD, **change}, format="json")
                self.assertEqual(response.status_code, 422)
                self.assertIn(message, response.json()["error"]["details"][field][0])
        self.assertEqual(get_user_model().objects.count(), 1)

    def test_cannot_grant_yourself_admin_rights(self):
        self.client.post(URL, {**GOOD, "is_staff": True, "is_superuser": True}, format="json")
        user = get_user_model().objects.get(username="dana@test.com")
        self.assertFalse(user.is_staff or user.is_superuser)

    def test_requires_csrf_token(self):
        response = APIClient(enforce_csrf_checks=True).post(URL, GOOD, format="json")
        self.assertEqual(response.status_code, 403)
