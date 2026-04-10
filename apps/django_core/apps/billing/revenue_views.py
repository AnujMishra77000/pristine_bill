from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DocumentType, RevenueRecord
from .revenue_services import (
    apply_revenue_search,
    profit_summary,
    revenue_summary,
    serialize_profit_record,
    serialize_revenue_record,
)


class TotalRevenueAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        search = str(request.query_params.get("search") or "").strip()
        document_type = str(request.query_params.get("document_type") or "").strip().upper()

        queryset = RevenueRecord.objects.filter(is_deleted=False).select_related("saved_bill")

        if document_type in {DocumentType.PURCHASE_ORDER, DocumentType.TAX_INVOICE}:
            queryset = queryset.filter(saved_bill__document_type=document_type)

        queryset = apply_revenue_search(queryset, search).order_by("-created_at")

        return Response(
            {
                "count": queryset.count(),
                "summary": revenue_summary(queryset),
                "results": [serialize_revenue_record(record) for record in queryset],
            }
        )


class ProfitReportAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        search = str(request.query_params.get("search") or "").strip()
        queryset = RevenueRecord.objects.filter(is_deleted=False).select_related("saved_bill")
        queryset = apply_revenue_search(queryset, search).order_by("-created_at")

        return Response(
            {
                "count": queryset.count(),
                "summary": profit_summary(queryset),
                "results": [serialize_profit_record(record) for record in queryset],
            }
        )
