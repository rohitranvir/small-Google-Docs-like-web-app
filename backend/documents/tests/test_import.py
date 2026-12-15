"""File import tests. Run with: python manage.py test"""
import io
import zipfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from documents.models import Document

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
DOCUMENT_XML = f"""<w:document {W}><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Head</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>bold</w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italic</w:t></w:r>
<w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>under</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>item</w:t></w:r></w:p>
</w:body></w:document>"""
NUMBERING_XML = f"""<w:numbering {W}>
<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>"""


def make_zip(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buffer.getvalue()


class ImportTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("a@test.com", "a@test.com", "pw")
        self.client.force_authenticate(self.user)

    def upload(self, name, data):
        return self.client.post(
            "/api/documents/import/", {"file": SimpleUploadedFile(name, data)}, format="multipart"
        )

    def assert_imports(self, name, data, title, content):
        response = self.upload(name, data)
        self.assertEqual(response.status_code, 201, response.content)
        body = response.json()
        self.assertEqual((body["title"], body["role"]), (title, "owner"))
        document = Document.objects.get(pk=body["id"])
        self.assertEqual(document.owner, self.user)
        self.assertEqual(document.content, content)
        self.assertEqual(body["content"], document.content)

    def assert_rejected(self, name, data, message):
        response = self.upload(name, data)
        self.assertEqual(response.status_code, 422, response.content)
        self.assertIn(message, response.json()["error"]["details"]["file"][0])
        self.assertEqual(Document.objects.count(), 0)

    def test_txt(self):
        self.assert_imports(
            "My notes.v2.TXT",
            b"a <b>&\r\nline two\r\n \r\n\r\nsecond",
            "My notes.v2",
            "<p>a &lt;b&gt;&amp;<br>line two</p><p>second</p>",
        )

    def test_txt_utf16(self):
        self.assert_imports("n.txt", "caf\u00e9".encode("utf-16"), "n", "<p>caf\u00e9</p>")

    def test_md(self):
        source = (
            b"# One\n\n#### Four\n\nwrapped\nline\n\n**b** *i* <u>u</u> [link](http://x.test)\n\n"
            b"- a\n  - nested\n\n1. x\n\n```py\nl1\nl2\n```\n\n<script>alert(1)</script>\n"
        )
        self.assert_imports(
            "readme.md",
            source,
            "readme",
            "<h1>One</h1><h3>Four</h3><p>wrapped line</p><p><strong>b</strong> <em>i</em> <u>u</u> link</p>"
            "<ul><li>a<ul><li>nested</li></ul></li></ul><ol><li>x</li></ol><p>l1<br>l2</p>",
        )

    def test_md_unclosed_code_tags_do_not_hang(self):
        # A regular expression used to take minutes on this.
        self.assertEqual(self.upload("a.md", b"<pre><code></pre>" * 20_000).status_code, 422)

    def test_docx(self):
        data = make_zip({"word/document.xml": DOCUMENT_XML, "word/numbering.xml": NUMBERING_XML})
        self.assert_imports(
            "Report.docx",
            data,
            "Report",
            "<h1>Head</h1><p><strong>bold</strong><em>italic</em><u>under</u></p>"
            "<ul><li>item</li></ul>",
        )

    def test_rejects_bad_files(self):
        real = make_zip({"word/document.xml": DOCUMENT_XML})
        cases = {
            "unsupported": ("a.pdf", b"%PDF", "Unsupported file type"),
            "no extension": ("notes", b"hi", "Unsupported file type"),
            "too large": ("a.txt", b"x" * (2 * 1024 * 1024 + 1), "maximum size is 2 MB"),
            "too much text": ("a.txt", b"x" * 600_000, "too much text"),
            "empty": ("a.txt", b"", "empty"),
            "binary as txt": ("a.txt", b"ab\x00cd", "readable text"),
            "bad encoding": ("a.md", b"\x80\x81\xff", "readable text"),
            "not a zip": ("a.docx", b"plain text", "corrupt"),
            "truncated": ("a.docx", real[: len(real) // 2], "corrupt"),
            "other zip": ("a.docx", make_zip({"xl/workbook.xml": "<x/>"}), "corrupt"),
            "too deep": ("a.md", b"<div>" * 50_000, "nested too deeply"),
            "broken xml": ("a.docx", make_zip({"word/document.xml": "<w:doc"}), "corrupt"),
        }
        for label, (name, data, message) in cases.items():
            with self.subTest(label):
                self.assert_rejected(name, data, message)

    def test_rejects_zip_bomb(self):
        with patch("documents.importers.MAX_DOCX_UNPACKED_BYTES", 100):
            data = make_zip({"word/document.xml": DOCUMENT_XML})
            self.assert_rejected("a.docx", data, "too large once unpacked")

    def test_requires_a_file_and_login(self):
        response = self.client.post("/api/documents/import/", {}, format="multipart")
        self.assertEqual(response.status_code, 422)
        self.client.force_authenticate(None)
        self.assertEqual(self.upload("a.txt", b"hi").status_code, 401)
