from django.db.models import QuerySet
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import CanCreateDocuments, CanManageBilling, ReadOnlyForAuditor

from .models import Document, DocumentHistory, DocumentStatus
from .serializers import DocumentHistorySerializer, DocumentSerializer
from .services import convert_quotation_to_invoice, duplicate_document, finalize_document


class DocumentViewSet(viewsets.ModelViewSet):
    queryset = Document.objects.select_related("buyer", "company").prefetch_related("lines").all()
    serializer_class = DocumentSerializer
    search_fields = ["serial_number", "po_number", "buyer__name", "buyer__company_name"]
    filterset_fields = ["document_type", "status", "tax_mode", "created_by"]
    ordering_fields = ["created_at", "updated_at", "grand_total"]

    def get_permissions(self):
        if self.action in ["list", "retrieve", "history"]:
            permission_classes = [ReadOnlyForAuditor]
        elif self.action in ["create", "update", "partial_update", "destroy", "duplicate", "convert_to_invoice"]:
            permission_classes = [CanCreateDocuments]
        elif self.action in ["finalize"]:
            permission_classes = [CanManageBilling]
        else:
            permission_classes = [CanCreateDocuments]
        return [permission() for permission in permission_classes]

    def get_queryset(self) -> QuerySet[Document]:
        return self.queryset.filter(is_deleted=False)

    def perform_destroy(self, instance: Document) -> None:
        instance.is_deleted = True
        instance.save(update_fields=["is_deleted", "updated_at"])

    @action(detail=True, methods=["post"])
    def finalize(self, request, pk=None):
        document = self.get_object()
        if document.status == DocumentStatus.FINALIZED:
            return Response({"detail": "Already finalized."}, status=status.HTTP_400_BAD_REQUEST)
        document = finalize_document(document=document, actor=request.user)
        return Response(self.get_serializer(document).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        source = self.get_object()
        duplicated = duplicate_document(source=source, actor=request.user)
        return Response(self.get_serializer(duplicated).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def convert_to_invoice(self, request, pk=None):
        source = self.get_object()
        converted = convert_quotation_to_invoice(quotation=source, actor=request.user)
        return Response(self.get_serializer(converted).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        document = self.get_object()
        qs = DocumentHistory.objects.filter(document=document, is_deleted=False)
        return Response(DocumentHistorySerializer(qs, many=True).data)


class DocumentHistoryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = DocumentHistory.objects.select_related("document", "action_by").filter(is_deleted=False)
    serializer_class = DocumentHistorySerializer
    search_fields = ["document__serial_number", "action", "remarks"]
    filterset_fields = ["action", "action_by"]
