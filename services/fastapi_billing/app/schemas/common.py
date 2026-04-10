from decimal import Decimal

from pydantic import BaseModel, Field


class MoneyBreakdown(BaseModel):
    subtotal: Decimal = Decimal("0.00")
    item_discount_total: Decimal = Decimal("0.00")
    document_discount_total: Decimal = Decimal("0.00")
    taxable_total: Decimal = Decimal("0.00")
    cgst_total: Decimal = Decimal("0.00")
    sgst_total: Decimal = Decimal("0.00")
    igst_total: Decimal = Decimal("0.00")
    tax_total: Decimal = Decimal("0.00")
    grand_total: Decimal = Decimal("0.00")
    rounded_total: Decimal = Decimal("0.00")


class APIMessage(BaseModel):
    message: str = Field(..., description="Response message")
