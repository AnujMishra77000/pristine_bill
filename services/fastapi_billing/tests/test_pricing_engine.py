from decimal import Decimal

from app.schemas.document import DiscountType, DocumentType, LineInput, PricingRequest, TaxMode
from app.services.pricing_engine import compute_pricing


def test_pricing_engine_with_item_and_document_discount() -> None:
    payload = PricingRequest(
        document_type=DocumentType.TAX_INVOICE,
        tax_mode=TaxMode.INTRA_STATE,
        lines=[
            LineInput(
                sr_no=1,
                item_description="Ceftriaxone 1g",
                quantity=Decimal("10"),
                hsn_code="3004",
                rate=Decimal("100"),
                unit="Nos",
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("10"),
                tax_percent=Decimal("12"),
            )
        ],
        document_discount_type=DiscountType.FLAT,
        document_discount_value=Decimal("50"),
    )

    result = compute_pricing(payload)

    assert result.totals.subtotal == Decimal("1000.00")
    assert result.totals.item_discount_total == Decimal("100.00")
    assert result.totals.document_discount_total == Decimal("50.00")
    assert result.totals.tax_total == Decimal("102.00")
    assert result.totals.grand_total == Decimal("952.00")
    assert result.totals.rounded_total == Decimal("952.00")
