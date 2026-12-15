"""Tests for serving the React app from Django. Run with: python manage.py test"""
import copy
import tempfile
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase, override_settings


class SpaTests(SimpleTestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        Path(folder.name, "index.html").write_text("REACT APP")
        templates = copy.deepcopy(settings.TEMPLATES)
        templates[0]["DIRS"] = [folder.name]
        override = override_settings(TEMPLATES=templates)
        override.enable()
        self.addCleanup(override.disable)

    def test_page_urls_serve_the_react_app(self):
        for path in ("/", "/login", "/signup", "/documents/5", "/some/unknown/page"):
            with self.subTest(path):
                response = self.client.get(path)
                self.assertContains(response, "REACT APP")
                self.assertIn("no-cache", response["Cache-Control"])

    def test_unknown_api_and_static_urls_are_not_swallowed(self):
        response = self.client.get("/api/nope")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["error"]["code"], "not_found")
        self.assertEqual(self.client.get("/static/nope.js").status_code, 404)
