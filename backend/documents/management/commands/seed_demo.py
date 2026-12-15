"""
Create demo users and sample documents:  python manage.py seed_demo

Safe to re-run: it resets the demo passwords, but leaves existing documents
(including any edits) alone.
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from documents.models import Document, DocumentShare

DEMO_PASSWORD = "password123"  # demo only, deliberately simple
DEMO_USERS = [
    ("alice@test.com", "Alice"),
    ("bob@test.com", "Bob"),
    ("carol@test.com", "Carol"),
]

# (owner, title, content, {shared_with: role})
DEMO_DOCUMENTS = [
    (
        "alice@test.com",
        "Welcome",
        "<h1>Welcome</h1><p>This is a <strong>rich text</strong> document with "
        "<em>italic</em> and <u>underlined</u> text.</p>"
        "<ul><li><p>Create documents</p></li><li><p>Share them</p></li></ul>",
        {},
    ),
    (
        "alice@test.com",
        "Project plan (shared)",
        "<h2>Milestones</h2><ol><li><p>Design</p></li><li><p>Build</p></li>"
        "<li><p>Ship</p></li></ol><p>Bob can edit this. Carol can only read it.</p>",
        {"bob@test.com": "editor", "carol@test.com": "viewer"},
    ),
    (
        "bob@test.com",
        "Bob's private notes",
        "<p>Only Bob can see this document.</p>",
        {},
    ),
]


class Command(BaseCommand):
    help = "Create demo users (alice, bob, carol) and sample documents."

    @transaction.atomic
    def handle(self, *args, **options):
        users = {}
        for email, first_name in DEMO_USERS:
            user, _ = get_user_model().objects.get_or_create(
                username=email, defaults={"email": email, "first_name": first_name}
            )
            user.set_password(DEMO_PASSWORD)
            user.save()
            users[email] = user

        for owner, title, content, shares in DEMO_DOCUMENTS:
            document, created = Document.objects.get_or_create(
                owner=users[owner], title=title, defaults={"content": content}
            )
            if created:
                for email, role in shares.items():
                    DocumentShare.objects.create(document=document, user=users[email], role=role)

        emails = ", ".join(users)
        self.stdout.write(self.style.SUCCESS(f"Seeded {emails} (password: {DEMO_PASSWORD})"))
