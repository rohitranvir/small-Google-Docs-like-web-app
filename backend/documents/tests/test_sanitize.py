"""HTML sanitization tests: the rules themselves, and every way HTML gets in."""
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from documents.models import Document
from documents.sanitize import sanitize_html


class SanitizeHtmlTests(SimpleTestCase):
    def test_editor_formatting_is_unchanged(self):
        html = (
            "<h1>a</h1><h2>b</h2><h3>c</h3><p><strong>d</strong><em>e</em><u>f</u><br></p>"
            '<ul><li><p>g</p></li></ul><ol start="3"><li><p>h</p></li></ol>'
            "<p>1 &lt; 2 &amp; 3</p>"
        )
        self.assertEqual(sanitize_html(html), html)

    def test_dangerous_html_is_removed(self):
        cases = {
            "script": ("<p>a</p><script>alert(1)</script>", "<p>a</p>"),
            "script, mixed case": ("<ScRiPt>alert(1)</sCrIpT>ok", "ok"),
            "style": ("<style>p{color:red}</style>ok", "ok"),
            "onclick": ('<p onclick="alert(1)">a</p>', "<p>a</p>"),
            "mixed case handler": ("<strong OnMouseOver=alert(1)>a</strong>", "<strong>a</strong>"),
            "img onerror": ("<p>a<img src=x onerror=alert(1)></p>", "<p>a</p>"),
            "svg onload": ("<svg onload=alert(1)></svg>ok", "ok"),
            "javascript: link": ('<a href="javascript:alert(1)">a</a>', "a"),
            "iframe": ('<iframe src="https://evil.test"></iframe>ok', "ok"),
            "inline style and class": ('<h1 style="x" class="y">a</h1>', "<h1>a</h1>"),
            "comment": ("<!-- hidden --><p>a</p>", "<p>a</p>"),
        }
        for label, (html, expected) in cases.items():
            with self.subTest(label):
                self.assertEqual(sanitize_html(html), expected)

    def test_escaped_html_stays_text(self):
        html = "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>"
        self.assertEqual(sanitize_html(html), html)


class SanitizedOnEveryWriteTests(APITestCase):
    """Each endpoint that accepts HTML must store the cleaned version."""

    dirty = '<p onclick="alert(1)">safe</p><script>alert(1)</script>'
    clean = "<p>safe</p>"

    def setUp(self):
        self.user = get_user_model().objects.create_user("a@test.com")
        self.client.force_authenticate(self.user)

    def assert_stored_clean(self, response, status):
        self.assertEqual(response.status_code, status)
        stored = Document.objects.get(pk=response.json()["id"]).content
        self.assertEqual(stored.strip(), self.clean)

    def test_create(self):
        body = {"title": "t", "content": self.dirty}
        self.assert_stored_clean(self.client.post("/api/documents/", body, format="json"), 201)

    def test_update(self):
        document = Document.objects.create(title="t", owner=self.user)
        url = f"/api/documents/{document.pk}/"
        self.assert_stored_clean(
            self.client.patch(url, {"content": self.dirty}, format="json"), 200
        )

    def test_markdown_import(self):
        upload = SimpleUploadedFile("t.md", self.dirty.encode())
        response = self.client.post("/api/documents/import/", {"file": upload}, format="multipart")
        self.assert_stored_clean(response, 201)


class NestingTests(APITestCase):
    def test_absurd_nesting_is_rejected_quickly(self):
        self.client.force_authenticate(get_user_model().objects.create_user("a@test.com"))
        attacks = {
            "lists": "<ul><li>" * 50_000,
            "hidden by wrong end tags": "<ul></b>" * 50_000,
            "hidden in attributes": '<ul title="</ul>">' * 25_000,
            "hidden in comments": "<ul><!-- </ul> -->" * 25_000,
        }
        for label, html in attacks.items():
            with self.subTest(label):
                response = self.client.post(
                    "/api/documents/", {"title": "t", "content": html}, format="json"
                )
                self.assertEqual(response.status_code, 422)
                self.assertIn("nested too deeply", response.json()["error"]["details"]["content"][0])

    def test_normal_nesting_and_unclosed_tags_are_fine(self):
        nested = "<ul><li><p>x</p>" * 30 + "</li></ul>" * 30
        self.assertEqual(sanitize_html(nested), nested)
        self.assertEqual(sanitize_html("<p>a" * 500), "<p>a</p>" * 500)
