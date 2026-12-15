"""Sharing endpoint tests. Run with: python manage.py test"""
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from documents.models import Document, DocumentShare


class ShareApiTests(APITestCase):
    def setUp(self):
        make_user = get_user_model().objects.create_user
        self.users = {
            name: make_user(f"{name}@test.com", f"{name}@test.com", "pw")
            for name in ("owner", "editor", "viewer", "stranger")
        }
        self.doc = Document.objects.create(title="Plan", owner=self.users["owner"])
        self.shares = {
            role: DocumentShare.objects.create(document=self.doc, user=self.users[role], role=role)
            for role in ("editor", "viewer")
        }
        self.url = f"/api/documents/{self.doc.pk}/shares/"

    def call(self, user, method, url, data=None):
        self.client.force_authenticate(self.users[user])
        return getattr(self.client, method)(url, data, format="json")

    def share_url(self, role):
        return f"{self.url}{self.shares[role].pk}/"

    def shared_with(self, user):
        shared = self.call(user, "get", "/api/documents/").json()["shared"]
        return [(d["id"], d["role"]) for d in shared]

    def test_share_change_role_and_revoke(self):
        self.assertEqual(self.shared_with("stranger"), [])

        # Emails are matched case-insensitively.
        body = {"email": "Stranger@Test.com", "role": "viewer"}
        created = self.call("owner", "post", self.url, body)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["email"], "stranger@test.com")
        self.assertEqual(self.shared_with("stranger"), [(self.doc.pk, "viewer")])

        url = f"{self.url}{created.json()['id']}/"
        self.assertEqual(self.call("owner", "patch", url, {"role": "editor"}).status_code, 200)
        self.assertEqual(self.shared_with("stranger"), [(self.doc.pk, "editor")])

        self.assertEqual(self.call("owner", "delete", url).status_code, 204)
        self.assertEqual(self.shared_with("stranger"), [])
        response = self.call("stranger", "get", f"/api/documents/{self.doc.pk}/")
        self.assertEqual(response.status_code, 404)

    def test_list_shares(self):
        response = self.call("owner", "get", self.url)
        self.assertEqual(
            [(s["email"], s["role"]) for s in response.json()],
            [("editor@test.com", "editor"), ("viewer@test.com", "viewer")],
        )

    def test_only_the_owner_can_manage_shares(self):
        new_share = {"email": "stranger@test.com", "role": "editor"}
        for user, expected in (("editor", 403), ("viewer", 403), ("stranger", 404)):
            for method, url, data in (
                ("get", self.url, None),
                ("post", self.url, new_share),
                ("patch", self.share_url("viewer"), {"role": "editor"}),
                ("delete", self.share_url("viewer"), None),
            ):
                with self.subTest(user=user, method=method):
                    self.assertEqual(self.call(user, method, url, data).status_code, expected)
        self.assertEqual(self.doc.shares.count(), 2)
        self.shares["viewer"].refresh_from_db()
        self.assertEqual(self.shares["viewer"].role, "viewer")

    def test_invalid_shares_return_clear_422_errors(self):
        cases = [
            ({"email": "nobody@test.com", "role": "editor"}, "email", "No user with"),
            ({"email": "owner@test.com", "role": "editor"}, "email", "already own"),
            ({"email": "editor@test.com", "role": "viewer"}, "email", "already shared"),
            ({"email": "not-an-email", "role": "editor"}, "email", "valid email"),
            ({"email": "stranger@test.com", "role": "owner"}, "role", "'editor' or 'viewer'"),
            ({"email": "stranger@test.com"}, "role", "required"),
        ]
        for body, field, message in cases:
            with self.subTest(body=body):
                response = self.call("owner", "post", self.url, body)
                self.assertEqual(response.status_code, 422)
                self.assertIn(message, response.json()["error"]["details"][field][0])

        for body in ({"role": "admin"}, {}):
            response = self.call("owner", "patch", self.share_url("viewer"), body)
            self.assertEqual(response.status_code, 422)
        self.assertEqual(self.doc.shares.count(), 2)

    def test_share_id_must_belong_to_the_document(self):
        other = Document.objects.create(title="Other", owner=self.users["owner"])
        url = f"/api/documents/{other.pk}/shares/{self.shares['viewer'].pk}/"
        self.assertEqual(self.call("owner", "delete", url).status_code, 404)
        self.assertTrue(DocumentShare.objects.filter(pk=self.shares["viewer"].pk).exists())
