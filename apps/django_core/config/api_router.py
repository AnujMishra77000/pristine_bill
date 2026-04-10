from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.audit.views import AuditLogViewSet
from apps.billing.credit_note_views import CreditNotePDFAPIView
from apps.billing.preview_views import (
    BillingItemMasterAPIView,
    BillingItemMasterDetailAPIView,
    BillingPDFAPIView,
    BillingPreviewAPIView,
    SavedBillDetailAPIView,
    SavedBillDownloadAPIView,
    SavedBillListAPIView,
    SavedBillSummaryAPIView,
)
from apps.billing.revenue_views import ProfitReportAPIView, TotalRevenueAPIView
from apps.billing.views import DocumentHistoryViewSet, DocumentViewSet
from apps.masters.views import (
    CompanyProfileViewSet,
    CustomerViewSet,
    DescriptionTemplateViewSet,
    NumberingSettingViewSet,
    ProductViewSet,
)

router = DefaultRouter()
router.register("documents", DocumentViewSet, basename="documents")
router.register("document-history", DocumentHistoryViewSet, basename="document-history")
router.register("masters/company", CompanyProfileViewSet, basename="master-company")
router.register("masters/customers", CustomerViewSet, basename="master-customers")
router.register("masters/products", ProductViewSet, basename="master-products")
router.register("masters/templates", DescriptionTemplateViewSet, basename="master-templates")
router.register("masters/numbering", NumberingSettingViewSet, basename="master-numbering")
router.register("audit-logs", AuditLogViewSet, basename="audit-logs")

urlpatterns = [
    path("", include(router.urls)),
    path("billing/preview/", BillingPreviewAPIView.as_view(), name="billing-preview"),
    path("billing/generate-pdf/", BillingPDFAPIView.as_view(), name="billing-generate-pdf"),
    path("billing/generate-credit-note-pdf/", CreditNotePDFAPIView.as_view(), name="billing-generate-credit-note-pdf"),
    path("billing/item-master/", BillingItemMasterAPIView.as_view(), name="billing-item-master"),
    path("billing/item-master/<int:item_id>/", BillingItemMasterDetailAPIView.as_view(), name="billing-item-master-detail"),
    path("billing/saved-bills/", SavedBillListAPIView.as_view(), name="billing-saved-bills"),
    path("billing/saved-bills/summary/", SavedBillSummaryAPIView.as_view(), name="billing-saved-bills-summary"),
    path("billing/saved-bills/<int:bill_id>/", SavedBillDetailAPIView.as_view(), name="billing-saved-bill-detail"),
    path("billing/saved-bills/<int:bill_id>/download/", SavedBillDownloadAPIView.as_view(), name="billing-saved-bill-download"),
    path("billing/revenue/", TotalRevenueAPIView.as_view(), name="billing-total-revenue"),
    path("billing/revenue/profit/", ProfitReportAPIView.as_view(), name="billing-profit-report"),
]
