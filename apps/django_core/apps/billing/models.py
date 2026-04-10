from decimal import Decimal

from django.conf import settings
from django.db import models

from apps.masters.models import CompanyProfile, Customer, Product
from pristine_billing.models import SoftDeleteModel


class DocumentType(models.TextChoices):
    PURCHASE_ORDER = "PURCHASE_ORDER", "Purchase Order"
    TAX_INVOICE = "TAX_INVOICE", "Tax Invoice"
    QUOTATION = "QUOTATION", "Quotation"


class DocumentStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    FINALIZED = "FINALIZED", "Finalized"
    CANCELLED = "CANCELLED", "Cancelled"


class DiscountType(models.TextChoices):
    FLAT = "FLAT", "Flat"
    PERCENT = "PERCENT", "Percent"


class TaxMode(models.TextChoices):
    INTRA_STATE = "INTRA_STATE", "Intra State"
    INTER_STATE = "INTER_STATE", "Inter State"


class Document(SoftDeleteModel):
    document_type = models.CharField(max_length=30, choices=DocumentType.choices)
    status = models.CharField(max_length=20, choices=DocumentStatus.choices, default=DocumentStatus.DRAFT)
    serial_number = models.CharField(max_length=40, unique=True)

    company = models.ForeignKey(CompanyProfile, on_delete=models.PROTECT, related_name="documents")
    buyer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="buyer_documents")
    consignee = models.ForeignKey(
        Customer, on_delete=models.PROTECT, related_name="consignee_documents", null=True, blank=True
    )

    po_number = models.CharField(max_length=50, blank=True)
    po_date = models.DateField(null=True, blank=True)
    amendment_date = models.DateField(null=True, blank=True)
    eway_bill_number = models.CharField(max_length=50, blank=True)
    vehicle_number = models.CharField(max_length=30, blank=True)
    buyer_order_number = models.CharField(max_length=50, blank=True)
    delivery_note_date = models.DateField(null=True, blank=True)
    destination = models.CharField(max_length=120, blank=True)
    terms_of_delivery = models.TextField(blank=True)

    tax_mode = models.CharField(max_length=20, choices=TaxMode.choices, default=TaxMode.INTRA_STATE)

    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    item_discount_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    document_discount_type = models.CharField(
        max_length=20, choices=DiscountType.choices, default=DiscountType.FLAT
    )
    document_discount_value = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    document_discount_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    taxable_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    cgst_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    sgst_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    igst_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    tax_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    rounded_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    amount_in_words = models.TextField(blank=True)

    notes = models.TextField(blank=True)
    terms_and_conditions = models.TextField(blank=True)

    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="documents")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.serial_number} ({self.document_type})"


class DocumentLine(SoftDeleteModel):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="lines")
    sr_no = models.PositiveIntegerField()
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    item_description = models.TextField()
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    hsn_code = models.CharField(max_length=20)
    rate = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    unit = models.CharField(max_length=20, default="Nos")

    discount_type = models.CharField(max_length=20, choices=DiscountType.choices, default=DiscountType.FLAT)
    discount_value = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))

    taxable_value = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    tax_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("18.00"))
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    line_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        ordering = ["sr_no"]
        unique_together = ("document", "sr_no")

    def __str__(self) -> str:
        return f"Line {self.sr_no} - {self.document.serial_number}"


class DocumentHistory(SoftDeleteModel):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="history_entries")
    action = models.CharField(max_length=40)
    action_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="document_actions")
    snapshot = models.JSONField(default=dict)
    remarks = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]


class SavedBill(SoftDeleteModel):
    document_type = models.CharField(
        max_length=30,
        choices=[
            (DocumentType.PURCHASE_ORDER, DocumentType.PURCHASE_ORDER.label),
            (DocumentType.TAX_INVOICE, DocumentType.TAX_INVOICE.label),
        ],
        db_index=True,
    )
    serial_number = models.CharField(max_length=60, db_index=True)
    client_name = models.CharField(max_length=200, db_index=True)
    client_gst_number = models.CharField(max_length=30, blank=True, db_index=True)
    billing_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    pdf_file = models.FileField(upload_to="saved_bills/%Y/%m/")

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"]),
            models.Index(fields=["document_type", "-created_at"]),
            models.Index(fields=["client_name"]),
            models.Index(fields=["client_gst_number"]),
        ]

    def __str__(self) -> str:
        return f"{self.get_document_type_display()} {self.serial_number} - {self.client_name}"


class RevenueRecord(SoftDeleteModel):
    saved_bill = models.OneToOneField(SavedBill, on_delete=models.CASCADE, related_name="revenue_record")
    client_name = models.CharField(max_length=200, db_index=True)
    client_gst_number = models.CharField(max_length=30, blank=True, db_index=True)

    product_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    gst_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    other_expenses = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    actual_cost = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    profit_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"]),
            models.Index(fields=["client_name"]),
            models.Index(fields=["client_gst_number"]),
        ]

    def __str__(self) -> str:
        return f"Revenue {self.saved_bill_id} - {self.client_name}"
