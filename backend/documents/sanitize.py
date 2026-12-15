"""Server-side HTML sanitizing. Never trust HTML sent by the browser."""
from html.parser import HTMLParser

import nh3

# Exactly what the editor toolbar can produce. Adding a formatting feature to
# the editor (links, code blocks, ...) means extending these as well.
ALLOWED_TAGS = {"p", "h1", "h2", "h3", "strong", "em", "u", "ul", "ol", "li", "br"}
ALLOWED_ATTRIBUTES = {"ol": {"start"}}  # numbered lists that don't begin at 1

# Parsing gets drastically slower with depth: 60,000 nested tags take minutes.
MAX_DEPTH = 200
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "source", "track", "wbr",
}  # fmt: skip


class HtmlTooDeepError(ValueError):
    def __init__(self):
        super().__init__("The formatting is nested too deeply.")


class _DepthChecker(HTMLParser):
    def __init__(self):
        super().__init__()
        self.open_tags = []

    def handle_starttag(self, tag, attrs):
        # A new <p> or <li> closes an unclosed one directly before it.
        if tag in VOID_TAGS or (tag in ("p", "li") and self.open_tags[-1:] == [tag]):
            return
        self.open_tags.append(tag)
        if len(self.open_tags) > MAX_DEPTH:
            raise HtmlTooDeepError()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)  # HTML ignores the slash in <b/>

    def handle_endtag(self, tag):
        # Remove only this tag, so badly nested HTML can't hide its real depth.
        for i in range(len(self.open_tags) - 1, -1, -1):
            if self.open_tags[i] == tag:
                del self.open_tags[i]
                return


def sanitize_html(html):
    """
    Drop all other tags and attributes (keeping text, except in script/style).
    Raises HtmlTooDeepError for absurdly nested input.
    """
    _DepthChecker().feed(html)
    return nh3.clean(html, tags=ALLOWED_TAGS, attributes=ALLOWED_ATTRIBUTES)
