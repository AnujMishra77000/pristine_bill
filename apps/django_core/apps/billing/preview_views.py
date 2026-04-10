from copy import deepcopy
import logging
from datetime import timedelta
from decimal import Decimal

from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Q
from django.http import FileResponse, HttpResponse
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.masters.models import Product

from .models import DocumentType, SavedBill
from .preview_serializers import BillingPreviewRequestSerializer
from .preview_services import build_preview_payload
from .revenue_services import record_revenue_for_saved_bill

SPACER_FIT_STEP_MM = Decimal("2.00")
MIN_LAYOUT_SCALE = Decimal("0.86")
MAX_LAYOUT_FIT_ATTEMPTS = 40

logger = logging.getLogger(__name__)


def _to_decimal(value: str | int | float | Decimal | None) -> Decimal:
    try:
        return Decimal(str(value or "0"))
    except Exception:
        return Decimal("0")


def _expected_pdf_pages(preview: dict) -> int:
    continuation_pages = preview.get("continuation_pages") or []
    return 1 + len(continuation_pages)


def _trim_last_page_spacer(preview: dict, step: Decimal) -> bool:
    pages = preview.get("continuation_pages") or []
    if pages:
        target_page = pages[-1]
        current_spacer = _to_decimal(target_page.get("spacer_mm"))
        next_spacer = max(current_spacer - step, Decimal("0"))
        if next_spacer == current_spacer:
            return False
        target_page["spacer_mm"] = f"{next_spacer:.2f}"
        return True

    current_spacer = _to_decimal(preview.get("first_page_spacer_mm"))
    next_spacer = max(current_spacer - step, Decimal("0"))
    if next_spacer == current_spacer:
        return False
    preview["first_page_spacer_mm"] = f"{next_spacer:.2f}"
    return True


def _grow_last_page_spacer(preview: dict, step: Decimal) -> bool:
    pages = preview.get("continuation_pages") or []
    if pages:
        target_page = pages[-1]
        current_spacer = _to_decimal(target_page.get("spacer_mm"))
        next_spacer = current_spacer + step
        if next_spacer == current_spacer:
            return False
        target_page["spacer_mm"] = f"{next_spacer:.2f}"
        return True

    current_spacer = _to_decimal(preview.get("first_page_spacer_mm"))
    next_spacer = current_spacer + step
    if next_spacer == current_spacer:
        return False
    preview["first_page_spacer_mm"] = f"{next_spacer:.2f}"
    return True


def _reduce_layout_scale(preview: dict) -> bool:
    current_scale = _to_decimal(preview.get("layout_scale", "1.00"))
    next_scale = max(current_scale - Decimal("0.01"), MIN_LAYOUT_SCALE)
    if next_scale == current_scale:
        return False
    preview["layout_scale"] = f"{next_scale:.2f}"
    return True


def _render_document_for_preview(HTML, request, preview: dict):
    html_content = render_to_string("billing/invoice_a4.html", {"doc": preview})
    base_url = str(request.build_absolute_uri("/"))

    try:
        return HTML(string=html_content, base_url=base_url).render()
    except Exception as exc:
        if preview.get("logo_uri"):
            logger.warning("PDF render failed with logo. Retrying without logo. error=%s", exc)
            fallback_preview = deepcopy(preview)
            fallback_preview["logo_uri"] = ""
            html_content = render_to_string("billing/invoice_a4.html", {"doc": fallback_preview})
            return HTML(string=html_content, base_url=base_url).render()
        raise


def _fit_preview_to_expected_pages(HTML, request, preview: dict) -> tuple[dict, object]:
    fitted_preview = deepcopy(preview)
    expected_pages = _expected_pdf_pages(fitted_preview)
    document = _render_document_for_preview(HTML, request, fitted_preview)

    for _ in range(MAX_LAYOUT_FIT_ATTEMPTS):
        if len(document.pages) <= expected_pages:
            break

        spacer_trimmed = _trim_last_page_spacer(fitted_preview, SPACER_FIT_STEP_MM)
        if not spacer_trimmed and not _reduce_layout_scale(fitted_preview):
            break

        document = _render_document_for_preview(HTML, request, fitted_preview)

    for _ in range(MAX_LAYOUT_FIT_ATTEMPTS):
        candidate_preview = deepcopy(fitted_preview)
        if not _grow_last_page_spacer(candidate_preview, SPACER_FIT_STEP_MM):
            break

        candidate_document = _render_document_for_preview(HTML, request, candidate_preview)
        if len(candidate_document.pages) > expected_pages:
            break

        fitted_preview = candidate_preview
        document = candidate_document

    return fitted_preview, document


def _save_generated_bill(*, validated_data: dict, preview: dict, pdf_bytes: bytes) -> SavedBill:
    document_type = str(preview.get("document_type") or "").upper()
    if document_type not in {DocumentType.PURCHASE_ORDER, DocumentType.TAX_INVOICE}:
        raise ValueError("Saving is available only for Purchase Order and Tax Invoice.")

    client_name = str(validated_data.get("save_client_name") or "").strip()
    if not client_name:
        raise ValueError("Client Name is required to save this bill.")

    buyer = validated_data.get("buyer") or {}
    client_gst_number = str(buyer.get("gst_number") or "").strip()

    totals = preview.get("totals") or {}
    billing_amount = _to_decimal(totals.get("rounded_total") or totals.get("grand_total") or "0")

    serial_number = str(preview.get("serial_number") or "DRAFT-001").strip() or "DRAFT-001"
    safe_serial = slugify(serial_number) or "draft-001"
    timestamp = timezone.now().strftime("%Y%m%d%H%M%S")
    file_name = f"{document_type}_{safe_serial}_{timestamp}.pdf"

    saved_bill = SavedBill(
        document_type=document_type,
        serial_number=serial_number,
        client_name=client_name,
        client_gst_number=client_gst_number,
        billing_amount=billing_amount,
    )
    saved_bill.pdf_file.save(file_name, ContentFile(pdf_bytes), save=False)
    saved_bill.save()
    return saved_bill


def _saved_bill_payload(saved_bill: SavedBill) -> dict:
    created_local = timezone.localtime(saved_bill.created_at)
    return {
        "id": saved_bill.id,
        "bill_type": saved_bill.get_document_type_display(),
        "document_type": saved_bill.document_type,
        "serial_number": saved_bill.serial_number,
        "date": created_local.date().isoformat(),
        "generated_at": created_local.isoformat(),
        "client_name": saved_bill.client_name,
        "client_gst_number": saved_bill.client_gst_number,
        "billing_amount": str(saved_bill.billing_amount),
        "download_url": f"/api/v1/billing/saved-bills/{saved_bill.id}/download/",
        "file_name": saved_bill.pdf_file.name.split("/")[-1],
    }


class BillingPreviewAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = BillingPreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        preview = build_preview_payload(serializer.validated_data)
        return Response(preview)


class BillingPDFAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = BillingPreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        preview = build_preview_payload(validated)

        try:
            from weasyprint import HTML
        except Exception as exc:  # pragma: no cover
            return Response(
                {"detail": f"PDF engine is not available: {exc}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            fitted_preview, document = _fit_preview_to_expected_pages(HTML, request, preview)
            pdf_bytes = document.write_pdf()
        except Exception as exc:
            logger.exception("PDF generation failed")
            return Response(
                {"detail": f"PDF generation failed: {exc}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        should_save_bill = bool(validated.get("save_bill"))
        if should_save_bill:
            try:
                with transaction.atomic():
                    saved_bill = _save_generated_bill(
                        validated_data=validated,
                        preview=fitted_preview,
                        pdf_bytes=pdf_bytes,
                    )
                    record_revenue_for_saved_bill(
                        saved_bill=saved_bill,
                        validated_data=validated,
                        preview=fitted_preview,
                    )
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        filename = f"{fitted_preview['document_type']}_{fitted_preview['serial_number']}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response


class SavedBillListAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        search = str(request.query_params.get("search") or "").strip()
        document_type = str(request.query_params.get("document_type") or "").strip().upper()
        period = str(request.query_params.get("period") or "").strip().upper()

        queryset = SavedBill.objects.filter(is_deleted=False)

        if document_type in {DocumentType.PURCHASE_ORDER, DocumentType.TAX_INVOICE}:
            queryset = queryset.filter(document_type=document_type)

        period_days = {
            "WEEKLY": 7,
            "MONTHLY": 30,
            "QUARTERLY": 90,
            "SIXMONTH": 182,
            "YEARLY": 365,
        }
        if period in period_days:
            threshold = timezone.now() - timedelta(days=period_days[period])
            queryset = queryset.filter(created_at__gte=threshold)

        if search:
            queryset = queryset.filter(
                Q(client_name__icontains=search)
                | Q(client_gst_number__icontains=search)
                | Q(serial_number__icontains=search)
            )

        queryset = queryset.order_by("-created_at")
        results = [_saved_bill_payload(bill) for bill in queryset]

        return Response({"count": len(results), "period": period or "ALL", "results": results})


class SavedBillDownloadAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request, bill_id: int):  # noqa: ARG002
        saved_bill = SavedBill.objects.filter(id=bill_id, is_deleted=False).first()
        if saved_bill is None:
            return Response({"detail": "Saved bill not found."}, status=status.HTTP_404_NOT_FOUND)

        if not saved_bill.pdf_file:
            return Response({"detail": "PDF file is not available for this bill."}, status=status.HTTP_404_NOT_FOUND)

        filename = saved_bill.pdf_file.name.split("/")[-1] or f"{saved_bill.document_type}_{saved_bill.serial_number}.pdf"
        return FileResponse(saved_bill.pdf_file.open("rb"), as_attachment=True, filename=filename)


class SavedBillDetailAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def delete(self, request, bill_id: int):  # noqa: ARG002
        saved_bill = SavedBill.objects.filter(id=bill_id, is_deleted=False).first()
        if saved_bill is None:
            return Response({"detail": "Saved bill not found."}, status=status.HTTP_404_NOT_FOUND)

        try:
            if saved_bill.pdf_file:
                saved_bill.pdf_file.delete(save=False)
        except Exception:
            logger.warning("Saved bill file delete failed. bill_id=%s", bill_id, exc_info=True)

        saved_bill.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedBillSummaryAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):  # noqa: ARG002
        base_queryset = SavedBill.objects.filter(is_deleted=False)
        now = timezone.now()

        def rolling_count(days: int) -> int:
            threshold = now - timedelta(days=days)
            return base_queryset.filter(created_at__gte=threshold).count()

        summary = {
            "weekly": rolling_count(7),
            "monthly": rolling_count(30),
            "quarterly": rolling_count(90),
            "sixmonth": rolling_count(182),
            "yearly": rolling_count(365),
        }

        by_type = {
            "purchase_order": base_queryset.filter(document_type=DocumentType.PURCHASE_ORDER).count(),
            "tax_invoice": base_queryset.filter(document_type=DocumentType.TAX_INVOICE).count(),
        }

        return Response(
            {
                "total_saved": base_queryset.count(),
                "counts": summary,
                "by_type": by_type,
            }
        )


class BillingItemMasterSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    item_description = serializers.CharField(max_length=200)
    hsn_code = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    rate = serializers.DecimalField(max_digits=12, decimal_places=2)
    unit = serializers.CharField(max_length=30, required=False, default="Nos")
    tax_percent = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, default=18)


def _serialize_product(product: Product) -> dict:
    return {
        "id": product.id,
        "item_description": product.name,
        "hsn_code": product.hsn_code,
        "rate": product.default_rate,
        "unit": product.unit,
        "tax_percent": product.tax_percent,
    }


def _build_unique_sku(item_name: str) -> str:
    base = slugify(item_name).replace("-", "").upper()[:24] or "ITEM"
    candidate = f"PB{base}"
    counter = 1
    while Product.objects.filter(sku=candidate).exists():
        candidate = f"PB{base[:20]}{counter:03d}"
        counter += 1
    return candidate


class BillingItemMasterAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):  # noqa: ARG002
        products = Product.objects.filter(is_deleted=False, is_active=True).order_by("name")
        payload = [_serialize_product(product) for product in products]
        return Response(BillingItemMasterSerializer(payload, many=True).data)

    def post(self, request):
        serializer = BillingItemMasterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        item_name = str(validated["item_description"]).strip()
        if not item_name:
            return Response({"detail": "Item description is required."}, status=status.HTTP_400_BAD_REQUEST)

        product = Product.objects.filter(name__iexact=item_name, is_deleted=False).order_by("-updated_at").first()
        is_created = False

        if product is None:
            product = Product.objects.create(
                name=item_name,
                sku=_build_unique_sku(item_name),
                description="",
                hsn_code=validated.get("hsn_code", ""),
                unit=validated.get("unit", "Nos") or "Nos",
                default_rate=validated["rate"],
                tax_percent=validated.get("tax_percent", 18),
                is_active=True,
            )
            is_created = True
        else:
            product.name = item_name
            product.hsn_code = validated.get("hsn_code", "")
            product.unit = validated.get("unit", "Nos") or "Nos"
            product.default_rate = validated["rate"]
            product.tax_percent = validated.get("tax_percent", product.tax_percent)
            product.is_active = True
            product.is_deleted = False
            product.save(
                update_fields=[
                    "name",
                    "hsn_code",
                    "unit",
                    "default_rate",
                    "tax_percent",
                    "is_active",
                    "is_deleted",
                    "updated_at",
                ]
            )

        status_code = status.HTTP_201_CREATED if is_created else status.HTTP_200_OK
        return Response(BillingItemMasterSerializer(_serialize_product(product)).data, status=status_code)


class BillingItemMasterDetailAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @staticmethod
    def _get_product(item_id: int) -> Product | None:
        return Product.objects.filter(id=item_id, is_deleted=False).first()

    def get(self, request, item_id: int):  # noqa: ARG002
        product = self._get_product(item_id)
        if product is None:
            return Response({"detail": "Item not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(BillingItemMasterSerializer(_serialize_product(product)).data)

    def patch(self, request, item_id: int):
        product = self._get_product(item_id)
        if product is None:
            return Response({"detail": "Item not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = BillingItemMasterSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        update_fields: list[str] = []

        if "item_description" in validated:
            item_name = str(validated["item_description"]).strip()
            if not item_name:
                return Response({"detail": "Item description is required."}, status=status.HTTP_400_BAD_REQUEST)
            product.name = item_name
            update_fields.append("name")

        if "hsn_code" in validated:
            product.hsn_code = validated["hsn_code"]
            update_fields.append("hsn_code")

        if "unit" in validated:
            product.unit = validated["unit"] or "Nos"
            update_fields.append("unit")

        if "rate" in validated:
            product.default_rate = validated["rate"]
            update_fields.append("default_rate")

        if "tax_percent" in validated:
            product.tax_percent = validated["tax_percent"]
            update_fields.append("tax_percent")

        if update_fields:
            product.save(update_fields=[*update_fields, "updated_at"])

        return Response(BillingItemMasterSerializer(_serialize_product(product)).data)

    def delete(self, request, item_id: int):  # noqa: ARG002
        product = self._get_product(item_id)
        if product is None:
            return Response({"detail": "Item not found."}, status=status.HTTP_404_NOT_FOUND)

        product.is_deleted = True
        product.is_active = False
        product.deleted_at = timezone.now()
        product.save(update_fields=["is_deleted", "is_active", "deleted_at", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)
