"""
The only place that decides who may do what with a document.

    role     read   edit title/content   delete / share
    owner    yes    yes                  yes
    editor   yes    yes                  403
    viewer   yes    403                  403
    none     404    404                  404   (don't reveal the document exists)
"""
from rest_framework.exceptions import NotFound
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import DocumentShare

OWNER = "owner"
EDITOR = DocumentShare.Role.EDITOR.value
VIEWER = DocumentShare.Role.VIEWER.value


def get_role(user, document):
    """Return the user's role on the document, or None for no access."""
    if document.owner_id == user.id:
        return OWNER
    return (
        DocumentShare.objects.filter(document=document, user=user)
        .values_list("role", flat=True)
        .first()
    )


def can_edit(role):
    return role in (OWNER, EDITOR)


def can_delete(role):
    return role == OWNER


def can_share(role):
    return role == OWNER


class DocumentPermission(BasePermission):
    """Object-level check; runs when a view calls get_object()."""

    def has_object_permission(self, request, view, document):
        role = get_role(request.user, document)
        if role is None:
            raise NotFound()
        document.my_role = role  # saves the serializer a second query

        if request.method in SAFE_METHODS:
            return True
        if request.method == "DELETE":
            return can_delete(role)
        return can_edit(role)


class DocumentSharePermission(DocumentPermission):
    """For the sharing endpoints: only the owner may list or change shares."""

    def has_object_permission(self, request, view, document):
        super().has_object_permission(request, view, document)  # 404 if no access
        return can_share(document.my_role)
