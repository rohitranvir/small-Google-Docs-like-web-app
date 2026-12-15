"""API tests. Run with: python manage.py test"""
from django.contrib.auth import get_user_model
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient, APITestCase

from documents.models import Document, DocumentShare

LIST_URL = "/api/documents/"


class DocumentApiTests(APITestCase):
    def setUp(self):
        make_user = get_user_model().objects.create_user
        self.users = {
            name: make_user(f"{name}@test.com", f"{name}@test.com", "pw", first_name=name.title())
            for name in ("owner", "editor", "viewer", "stranger")
        }
        self.doc = Document.objects.create(
            title="Plan", content="<p>hi</p>", owner=self.users["owner"]
        )
        for role in ("editor", "viewer"):
            DocumentShare.objects.create(document=self.doc, user=self.users[role], role=role)
        self.url = f"{LIST_URL}{self.doc.pk}/"

    def as_user(self, name):
        self.client.force_authenticate(self.users[name])
        return self.client

    def test_permission_matrix(self):
        # DELETE runs last, and the owner last of all, so the doc exists throughout.
        make_user = get_user_model().objects.create_user
        expected = {  # (read, update, share, delete)
            "stranger": (404, 404, 404, 404),
            "viewer": (200, 403, 403, 403),
            "editor": (200, 200, 403, 403),
            "owner": (200, 200, 201, 204),
        }
        for name, statuses in expected.items():
            with self.subTest(role=name):
                # Someone new each time, so sharing can only fail on permissions.
                invitee = make_user(f"invited-by-{name}@test.com").username
                client = self.as_user(name)
                title_before = Document.objects.get(pk=self.doc.pk).title
                actual = (
                    client.get(self.url).status_code,
                    client.patch(self.url, {"title": f"By {name}"}, format="json").status_code,
                    client.post(
                        f"{self.url}shares/", {"email": invitee, "role": "viewer"}, format="json"
                    ).status_code,
                )
                # A refused request must not have changed anything either.
                title = Document.objects.get(pk=self.doc.pk).title
                self.assertEqual(title, f"By {name}" if statuses[1] == 200 else title_before)
                self.assertEqual(
                    DocumentShare.objects.filter(user__username=invitee).exists(),
                    statuses[2] == 201,
                )
                actual += (client.delete(self.url).status_code,)
                self.assertEqual(actual, statuses)
                self.assertEqual(
                    Document.objects.filter(pk=self.doc.pk).exists(), statuses[3] != 204
                )

    def test_hidden_and_missing_documents_look_identical(self):
        client = self.as_user("stranger")
        hidden, missing = client.get(self.url), client.get(f"{LIST_URL}999999/")
        self.assertEqual(hidden.status_code, missing.status_code)
        self.assertEqual(hidden.json(), missing.json())

    def test_list_separates_owned_from_shared(self):
        data = self.as_user("owner").get(LIST_URL).json()
        self.assertEqual([d["role"] for d in data["owned"]], ["owner"])
        self.assertEqual(data["shared"], [])

        data = self.as_user("viewer").get(LIST_URL).json()
        self.assertEqual(data["owned"], [])
        self.assertEqual(
            {k: data["shared"][0][k] for k in ("id", "title", "owner_name", "role")},
            {"id": self.doc.pk, "title": "Plan", "owner_name": "Owner", "role": "viewer"},
        )
        self.assertEqual(self.as_user("stranger").get(LIST_URL).json(), {"owned": [], "shared": []})

    def test_create_keeps_formatting_and_strips_unsafe_html(self):
        safe = "<h1>T</h1><p><strong>b</strong> <em>i</em> <u>u</u><br></p><ul><li><p>x</p></li></ul>"
        unsafe = '<p onclick="x()">ok</p><script>alert(1)</script><img src=x onerror=x()>'
        response = self.as_user("owner").post(
            LIST_URL, {"title": "New", "content": safe + unsafe}, format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["role"], "owner")
        self.assertEqual(Document.objects.get(pk=response.json()["id"]).content, safe + "<p>ok</p>")

    def test_patch_cannot_change_owner(self):
        self.as_user("editor").patch(
            self.url, {"owner": self.users["editor"].pk, "title": "T"}, format="json"
        )
        self.doc.refresh_from_db()
        self.assertEqual(self.doc.owner, self.users["owner"])

    def test_invalid_input_returns_422(self):
        client = self.as_user("owner")
        cases = [
            ("title", {}),
            ("title", {"title": "   "}),
            ("title", {"title": "x" * 201}),
            ("content", {"title": "ok", "content": "x" * 500_001}),
        ]
        for field, payload in cases:
            with self.subTest(field=field, keys=list(payload)):
                response = client.post(LIST_URL, payload, format="json")
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json()["error"]["code"], "validation_error")
                self.assertIn(field, response.json()["error"]["details"])
        self.assertEqual(
            client.post(LIST_URL, {"title": "x" * 200}, format="json").status_code, 201
        )

    def test_updates_lock_the_row(self):
        # Prevents a rename from undoing someone else's content save.
        if not connection.features.has_select_for_update:
            self.skipTest("This database has no row locks.")
        share = DocumentShare.objects.get(document=self.doc, user=self.users["viewer"])
        for url, body in (
            (self.url, {"title": "New"}),
            (f"{self.url}shares/{share.pk}/", {"role": "editor"}),
        ):
            with self.subTest(url=url), CaptureQueriesContext(connection) as queries:
                self.as_user("owner").patch(url, body, format="json")
            self.assertTrue(any("FOR UPDATE" in q["sql"] for q in queries.captured_queries))

    def test_oversized_and_malformed_requests_get_json_errors(self):
        client = self.as_user("owner")
        response = client.post(LIST_URL, {"title": "t", "content": "x" * 3_000_000}, format="json")
        self.assertEqual((response.status_code, response.json()["error"]["code"]), (413, "too_large"))
        fields = {f"field{i}": "x" for i in range(1_001)}
        response = client.post(f"{LIST_URL}import/", fields, format="multipart")
        self.assertEqual((response.status_code, response.json()["error"]["code"]), (400, "bad_request"))

    def test_anonymous_gets_401(self):
        response = self.client.get(LIST_URL)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()["error"]["code"], "not_authenticated")


class AuthTests(APITestCase):
    def test_login_logout_with_real_csrf_checks(self):
        get_user_model().objects.create_user("a@test.com", "a@test.com", "pw")
        client = APIClient(enforce_csrf_checks=True)
        good = {"email": "A@test.com", "password": "pw"}

        def post(path, data=None):
            token = client.cookies["csrftoken"].value
            return client.post(path, data, format="json", HTTP_X_CSRFTOKEN=token)

        # No token: rejected even with the right password.
        self.assertEqual(client.post("/api/auth/login", good, format="json").status_code, 403)

        # /me is 401 while logged out, but still hands out the CSRF cookie.
        self.assertEqual(client.get("/api/auth/me").status_code, 401)
        self.assertEqual(post("/api/auth/login", {**good, "password": "no"}).status_code, 401)
        self.assertEqual(post("/api/auth/login", good).status_code, 200)
        self.assertEqual(client.get("/api/auth/me").json()["email"], "a@test.com")

        # Logged-in writes need the token too.
        self.assertEqual(client.post("/api/auth/logout").status_code, 403)
        self.assertEqual(post("/api/auth/logout").status_code, 204)
        self.assertEqual(client.get("/api/auth/me").status_code, 401)
