from rest_framework import mixins, viewsets

from apps.accounts.permissions import ReadOnlyForAuditor

from .models import AuditLog
from .serializers import AuditLogSerializer


class AuditLogViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = AuditLog.objects.select_related("actor").all()
    serializer_class = AuditLogSerializer
    permission_classes = [ReadOnlyForAuditor]
    search_fields = ["action", "entity_type", "entity_id", "actor__username"]
    filterset_fields = ["action", "entity_type"]
