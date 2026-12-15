from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import serializers

from accounts.serializers import display_name

from .models import Document, DocumentShare
from .permissions import get_role
from .sanitize import HtmlTooDeepError, sanitize_html


class DocumentSummarySerializer(serializers.ModelSerializer):
    """List item: everything except the content."""

    owner_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()  # the current user's role

    class Meta:
        model = Document
        fields = ["id", "title", "updated_at", "owner_name", "role"]

    def get_owner_name(self, document):
        return display_name(document.owner)

    def get_role(self, document):
        # Views usually set my_role already, which avoids a query per row.
        if hasattr(document, "my_role"):
            return document.my_role
        return get_role(self.context["request"].user, document)


class DocumentSerializer(DocumentSummarySerializer):
    """Full document. Only title and content are writable."""

    title = serializers.CharField(min_length=1, max_length=200)
    content = serializers.CharField(
        required=False,
        allow_blank=True,
        trim_whitespace=False,
        max_length=settings.DOCUMENT_MAX_CONTENT_CHARS,
    )

    class Meta(DocumentSummarySerializer.Meta):
        fields = ["id", "title", "content", "created_at", "updated_at", "owner_name", "role"]
        read_only_fields = ["created_at", "updated_at"]

    def validate_content(self, value):
        try:
            return sanitize_html(value)
        except HtmlTooDeepError as error:
            raise serializers.ValidationError(str(error))


class ImportSerializer(serializers.Serializer):
    """Multipart upload with one `file` field. Checks live in importers.py."""

    file = serializers.FileField()


def role_field():
    return serializers.ChoiceField(
        choices=DocumentShare.Role.choices,
        error_messages={"invalid_choice": "Role must be 'editor' or 'viewer'."},
    )


class ShareSerializer(serializers.ModelSerializer):
    """A share as shown to the owner. Only the role can be changed."""

    email = serializers.EmailField(source="user.email", read_only=True)
    name = serializers.SerializerMethodField()
    role = role_field()

    class Meta:
        model = DocumentShare
        fields = ["id", "email", "name", "role"]

    def get_name(self, share):
        return display_name(share.user)


class ShareCreateSerializer(serializers.Serializer):
    """Input for a new share. Needs the document in the serializer context."""

    email = serializers.EmailField()
    role = role_field()

    def validate_email(self, value):
        # Usernames are lowercased emails, the same lookup that login uses.
        user = get_user_model().objects.filter(username=value.lower()).first()
        if user is None:
            raise serializers.ValidationError("No user with this email address.")
        if user.id == self.context["document"].owner_id:
            raise serializers.ValidationError("You already own this document.")
        self.user = user
        return value

    def create(self, validated_data):
        # get_or_create relies on the unique constraint, so two simultaneous
        # requests can't create a duplicate or crash.
        share, created = DocumentShare.objects.get_or_create(
            document=self.context["document"],
            user=self.user,
            defaults={"role": validated_data["role"]},
        )
        if not created:
            raise serializers.ValidationError(
                {"email": ["This document is already shared with this user."]}
            )
        return share
