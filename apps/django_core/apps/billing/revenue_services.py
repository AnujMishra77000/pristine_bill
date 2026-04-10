from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Q, QuerySet, Sum
from django.utils import timezone

from .models import RevenueRecord, SavedBill

TWOPLACES = Decimal("0.01")


def _to_decimal(value: str | int | float | Decimal | None) -> Decimal:
    try:
        return Decimal(str(value if value is not None else "0"))
    except Exception:
        return Decimal("0")


def _q(value: Decimal | str | int | float) -> Decimal:
    return Decimal(value).quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def _format_decimal(value: Decimal | str | int | float | None) -> str:
    return f"{_q(_to_decimal(value)):.2f}"


def _resolve_product_cost(validated_data: dict, preview: dict) -> Decimal:
    totals = preview.get("totals") or {}
    default_product_cost = _to_decimal(
        totals.get("subtotal") or totals.get("taxable_total") or totals.get("net_after_discount") or totals.get("rounded_total") or "0"
    )

    incoming_product_cost = validated_data.get("revenue_product_cost")
    if incoming_product_cost is None:
        return _q(default_product_cost)

    parsed_product_cost = _to_decimal(incoming_product_cost)
    if parsed_product_cost <= 0 and default_product_cost > 0:
        return _q(default_product_cost)

    return _q(parsed_product_cost)


def _resolve_gst_percent(validated_data: dict, preview: dict) -> Decimal:
    candidate = validated_data.get("gst_percent")
    if candidate is not None:
        parsed = _to_decimal(candidate)
        if parsed >= 0:
            return _q(parsed)

    lines = preview.get("lines") or []
    for line in lines:
        parsed = _to_decimal((line or {}).get("tax_percent", "0"))
        if parsed > 0:
            return _q(parsed)

    return Decimal("18.00")


def record_revenue_for_saved_bill(*, saved_bill: SavedBill, validated_data: dict, preview: dict) -> RevenueRecord:
    product_cost = _resolve_product_cost(validated_data, preview)
    gst_percent = _resolve_gst_percent(validated_data, preview)
    gst_amount = _q(product_cost * (gst_percent / Decimal("100")))

    actual_cost = max(_q(_to_decimal(validated_data.get("revenue_actual_cost") or "0")), Decimal("0.00"))
    other_expenses = max(_q(_to_decimal(validated_data.get("revenue_other_expenses") or "0")), Decimal("0.00"))
    profit_amount = _q(product_cost - actual_cost)

    revenue_record, _ = RevenueRecord.objects.update_or_create(
        saved_bill=saved_bill,
        defaults={
            "client_name": saved_bill.client_name,
            "client_gst_number": saved_bill.client_gst_number,
            "product_cost": product_cost,
            "gst_amount": gst_amount,
            "other_expenses": other_expenses,
            "actual_cost": actual_cost,
            "profit_amount": profit_amount,
        },
    )
    return revenue_record


def apply_revenue_search(queryset: QuerySet[RevenueRecord], search: str) -> QuerySet[RevenueRecord]:
    term = str(search or "").strip()
    if not term:
        return queryset

    return queryset.filter(
        Q(client_name__icontains=term)
        | Q(client_gst_number__icontains=term)
        | Q(saved_bill__serial_number__icontains=term)
    )


def serialize_revenue_record(record: RevenueRecord) -> dict:
    created_local = timezone.localtime(record.created_at)
    return {
        "id": record.id,
        "bill_type": record.saved_bill.get_document_type_display(),
        "document_type": record.saved_bill.document_type,
        "serial_number": record.saved_bill.serial_number,
        "client_name": record.client_name,
        "client_gst_number": record.client_gst_number,
        "product_cost": _format_decimal(record.product_cost),
        "gst_amount": _format_decimal(record.gst_amount),
        "other_expenses": _format_decimal(record.other_expenses),
        "actual_cost": _format_decimal(record.actual_cost),
        "profit_amount": _format_decimal(record.profit_amount),
        "date": created_local.date().isoformat(),
        "created_at": created_local.isoformat(),
    }


def serialize_profit_record(record: RevenueRecord) -> dict:
    created_local = timezone.localtime(record.created_at)
    return {
        "id": record.id,
        "client_name": record.client_name,
        "product_cost": _format_decimal(record.product_cost),
        "actual_cost": _format_decimal(record.actual_cost),
        "profit_amount": _format_decimal(record.profit_amount),
        "date": created_local.date().isoformat(),
        "created_at": created_local.isoformat(),
    }


def revenue_summary(queryset: QuerySet[RevenueRecord]) -> dict:
    aggregated = queryset.aggregate(
        total_product_cost=Sum("product_cost"),
        total_gst_amount=Sum("gst_amount"),
        total_other_expenses=Sum("other_expenses"),
        total_profit=Sum("profit_amount"),
    )
    return {
        "total_product_cost": _format_decimal(aggregated.get("total_product_cost")),
        "total_gst_amount": _format_decimal(aggregated.get("total_gst_amount")),
        "total_other_expenses": _format_decimal(aggregated.get("total_other_expenses")),
        "total_profit": _format_decimal(aggregated.get("total_profit")),
    }


def profit_summary(queryset: QuerySet[RevenueRecord]) -> dict:
    aggregated = queryset.aggregate(
        total_product_cost=Sum("product_cost"),
        total_actual_cost=Sum("actual_cost"),
        total_profit=Sum("profit_amount"),
    )
    return {
        "total_product_cost": _format_decimal(aggregated.get("total_product_cost")),
        "total_actual_cost": _format_decimal(aggregated.get("total_actual_cost")),
        "total_profit": _format_decimal(aggregated.get("total_profit")),
    }
