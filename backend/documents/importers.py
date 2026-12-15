"""
Turn an uploaded .txt, .md or .docx file into (title, sanitized HTML).

Nothing is written to our storage: the file is read, converted and dropped.
Every problem is raised as an ImportFileError with a message fit for the user.
"""
import io
import re
import zipfile
from html import escape
from pathlib import PurePath

import mammoth
from django.conf import settings
from markdown_it import MarkdownIt

from .sanitize import HtmlTooDeepError, sanitize_html

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
# A small zip can expand enormously, and converting the XML inside takes far more
# memory than its size. Images barely compress, so real documents fit in this.
MAX_DOCX_UNPACKED_BYTES = 6 * 1024 * 1024


class ImportFileError(Exception):
    """The file can't be imported; str(error) is shown to the user."""


def import_file(upload):
    path = PurePath(upload.name)
    converter = CONVERTERS.get(path.suffix.lower())
    if converter is None:
        raise ImportFileError("Unsupported file type. Please upload a .txt, .md or .docx file.")
    if upload.size > MAX_UPLOAD_BYTES:
        raise ImportFileError("This file is too large. The maximum size is 2 MB.")

    # The editor has no H4-H6, so use the closest heading instead of losing it.
    html = re.sub(r"<(/?)h[4-6]\b", r"<\1h3", converter(upload.read()))
    try:
        html = _strip_layout_whitespace(sanitize_html(html))
    except HtmlTooDeepError as error:
        raise ImportFileError(str(error)) from None
    if len(html) > settings.DOCUMENT_MAX_CONTENT_CHARS:
        raise ImportFileError("This file contains too much text for one document.")

    title = path.stem.strip()[:200].strip() or "Untitled document"
    return title, html


def _decode(data):
    """Decode text files: UTF-8, or UTF-16 when it has a byte order mark."""
    encoding = "utf-16" if data.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
    try:
        text = data.decode(encoding)
    except UnicodeDecodeError:
        text = None
    if text is None or "\x00" in text:  # NUL bytes mean a renamed binary file
        raise ImportFileError("This file isn't readable text. Please save it as UTF-8 and try again.")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def convert_txt(data):
    blocks = re.split(r"\n\s*\n", _decode(data).strip())
    # Blank lines separate paragraphs; single line breaks are kept as <br>.
    return "".join(f"<p>{escape(b.strip()).replace(chr(10), '<br>')}</p>" for b in blocks)


def _render_code_block(self, tokens, idx, options, env):
    """The editor has no code blocks: use a paragraph that keeps its line breaks."""
    return f"<p>{escape(tokens[idx].content.rstrip()).replace(chr(10), '<br>')}</p>"


def convert_md(data):
    # Raw HTML inside Markdown passes through here; the sanitizer deals with it.
    markdown = MarkdownIt("commonmark")
    markdown.add_render_rule("fence", _render_code_block)
    markdown.add_render_rule("code_block", _render_code_block)
    return markdown.render(_decode(data))


# Added to mammoth's defaults, which ignore underline and the Title style.
DOCX_STYLE_MAP = """
u => u
p[style-name='Title'] => h1:fresh
"""


def convert_docx(data):
    corrupt = ImportFileError("This .docx file is corrupt or isn't a real Word document.")
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
    except zipfile.BadZipFile:
        raise corrupt from None
    # Other Office files are zips too; only Word has this part.
    if not any(entry.filename.startswith("word/") for entry in entries):
        raise corrupt
    if sum(entry.file_size for entry in entries) > MAX_DOCX_UNPACKED_BYTES:
        raise ImportFileError("This .docx file is too large once unpacked.")

    try:
        result = mammoth.convert_to_html(
            io.BytesIO(data),
            style_map=DOCX_STYLE_MAP,
            # Images aren't supported, so don't spend time base64-encoding them.
            convert_image=mammoth.images.img_element(lambda image: {}),
        )
    except Exception:  # damaged XML can fail in many ways inside mammoth
        raise corrupt from None
    return result.value


BLOCK_TAG = re.compile(r"(</?(?:p|h[1-3]|ul|ol|li|br)\b[^>]*>)")


def _strip_layout_whitespace(html):
    """
    Treat line breaks in the HTML source the way a browser does. The editor
    preserves whitespace, so it would show them as real breaks.
    """
    parts = BLOCK_TAG.split(html)
    return "".join(part.strip(" \t\r\n").replace("\n", " ") for part in parts)


CONVERTERS = {".txt": convert_txt, ".md": convert_md, ".docx": convert_docx}
