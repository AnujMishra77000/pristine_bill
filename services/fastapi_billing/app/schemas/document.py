from datetime import date
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import MoneyBreakdown


class DocumentType(str, Enum):
    PURCHASE_ORDER = "PURCHASE_ORDER"
    TAX_INVOICE = "TAX_INVOICE"
    QUOTATION = "QUOTATION"


class DiscountType(str, Enum):
    FLAT = "FLAT"
    PERCENT = "PERCENT"


class TaxMode(str, Enum):
    INTRA_STATE = "INTRA_STATE"
    INTER_STATE = "INTER_STATE"


class CompanyInfo(BaseModel):
    name: str
    address: str
    email: EmailStr
    gst_number: str
    bank_name: str
    account_number: str
    ifsc_code: str


class PartyInfo(BaseModel):
    name: str
    company_name: str | None = None
    address: str
    gst_number: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    state: str | None = None
    state_code: str | None = None


class DocumentMeta(BaseModel):
    po_no: str | None = None
    po_date: date | None = None
    amendment_date: date | None = None
    eway_bill_no: str | None = None
    vehicle_no: str | None = None
    buyer_order_no: str | None = None
    delivery_note_date: date | None = None
    destination: str | None = None
    terms_of_delivery: str | None = None


class LineInput(BaseModel):
    sr_no: int
    item_description: str
    quantity: Decimal = Decimal("0.00")
    hsn_code: str
    rate: Decimal = Decimal("0.00")
    unit: str = "Nos"
    discount_type: DiscountType = DiscountType.FLAT
    discount_value: Decimal = Decimal("0.00")
    tax_percent: Decimal = Decimal("18.00")


class LineComputed(LineInput):
    base_value: Decimal = Decimal("0.00")
    discount_amount: Decimal = Decimal("0.00")
    taxable_value: Decimal = Decimal("0.00")
    tax_amount: Decimal = Decimal("0.00")
    line_total: Decimal = Decimal("0.00")


class PricingRequest(BaseModel):
    document_type: DocumentType
    tax_mode: TaxMode = TaxMode.INTRA_STATE
    lines: list[LineInput]
    document_discount_type: DiscountType = DiscountType.FLAT
    document_discount_value: Decimal = Decimal("0.00")


class PricingResponse(BaseModel):
    lines: list[LineComputed]
    totals: MoneyBreakdown
    amount_in_words: str


class DocumentCreateRequest(BaseModel):
    document_type: DocumentType
    serial_number: str
    company: CompanyInfo
    buyer: PartyInfo
    consignee: PartyInfo | None = None
    metadata: DocumentMeta = DocumentMeta()
    tax_mode: TaxMode = TaxMode.INTRA_STATE
    lines: list[LineInput]
    document_discount_type: DiscountType = DiscountType.FLAT
    document_discount_value: Decimal = Decimal("0.00")
    notes: str = ""
    terms_and_conditions: str = ""


class DocumentPreviewResponse(BaseModel):
    serial_number: str
    document_type: DocumentType
    company: CompanyInfo
    buyer: PartyInfo
    consignee: PartyInfo | None = None
    metadata: DocumentMeta
    lines: list[LineComputed]
    totals: MoneyBreakdown
    amount_in_words: str
    notes: str
    terms_and_conditions: str
