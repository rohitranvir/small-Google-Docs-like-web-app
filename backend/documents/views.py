from django.db import transaction
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .importers import ImportFileError, import_file
from .models import Document, DocumentShare
from .permissions import OWNER, DocumentPermission, DocumentSharePermission
from .serializers import (
    DocumentSerializer,
    DocumentSummarySerializer,
    ImportSerializer,
    ShareCreateSerializer,
    ShareSerializer,
)


class DocumentListCreateView(APIView):
    def get(self, request):
        # List pages never show content, so don't load it.
        owned = list(
            Document.objects.filter(owner=request.user).select_related("owner").defer("content")
        )
        for document in owned:
            document.my_role = OWNER

        shares = (
            DocumentShare.objects.filter(user=request.user)
            .select_related("document__owner")
            .defer("document__content")
            .order_by("-document__updated_at")
        )
        shared = []
        for share in shares:
            share.document.my_role = share.role
            shared.append(share.document)

        return Response(
            {
                "owned": DocumentSummarySerializer(owned, many=True).data,
                "shared": DocumentSummarySerializer(shared, many=True).data,
            }
        )

    def post(self, request):
        serializer = DocumentSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(owner=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class DocumentImportView(APIView):
    """Create a document from an uploaded .txt, .md or .docx file."""

    parser_classes = [MultiPartParser]

    def post(self, request):
        upload = ImportSerializer(data=request.data)
        upload.is_valid(raise_exception=True)
        try:
            title, content = import_file(upload.validated_data["file"])
        except ImportFileError as error:
            raise ValidationError({"file": [str(error)]})

        document = Document.objects.create(title=title, content=content, owner=request.user)
        serializer = DocumentSerializer(document, context={"request": request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class DocumentDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Document.objects.select_related("owner")
    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated, DocumentPermission]
    http_method_names = ["get", "patch", "delete", "head", "options"]  # no PUT

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.method == "PATCH":
            # Lock the row. Saving writes every column, so without this a rename
            # could undo a content save, or bring back a just-deleted document.
            queryset = queryset.select_for_update(of=("self",))
        return queryset

    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        return super().patch(request, *args, **kwargs)


class ShareBaseView(generics.GenericAPIView):
    """get_object() returns the document, and only lets its owner through."""

    queryset = Document.objects.all()
    permission_classes = [IsAuthenticated, DocumentSharePermission]


class ShareListCreateView(ShareBaseView):
    def get(self, request, pk):
        shares = self.get_object().shares.select_related("user").order_by("id")
        return Response(ShareSerializer(shares, many=True).data)

    def post(self, request, pk):
        serializer = ShareCreateSerializer(
            data=request.data, context={"document": self.get_object()}
        )
        serializer.is_valid(raise_exception=True)
        share = serializer.save()
        return Response(ShareSerializer(share).data, status=status.HTTP_201_CREATED)


class ShareDetailView(ShareBaseView):
    def get_share(self, share_id, lock=False):
        # Looked up through the document, so a share of another document is a 404.
        shares = self.get_object().shares.all()
        if lock:  # so that saving can't bring back a share removed meanwhile
            shares = shares.select_for_update()
        return generics.get_object_or_404(shares, pk=share_id)

    @transaction.atomic
    def patch(self, request, pk, share_id):
        # Role is the only editable field, so it is required here too.
        serializer = ShareSerializer(self.get_share(share_id, lock=True), data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk, share_id):
        self.get_share(share_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
