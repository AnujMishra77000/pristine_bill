from django.db import models

from pristine_billing.models import SoftDeleteModel


class CompanyProfile(SoftDeleteModel):
    legal_name = models.CharField(max_length=200)
    brand_name = models.CharField(max_length=200, blank=True)
    address = models.TextField()
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    gst_number = models.CharField(max_length=20)
    state = models.CharField(max_length=100)
    state_code = models.CharField(max_length=10)
    logo = models.ImageField(upload_to="company/logo/", null=True, blank=True)
    signature_image = models.ImageField(upload_to="company/signatures/", null=True, blank=True)
    bank_name = models.CharField(max_length=150)
    account_number = models.CharField(max_length=64)
    ifsc_code = models.CharField(max_length=20)
    is_default = models.BooleanField(default=False)

    def __str__(self) -> str:
        return self.legal_name


class Customer(SoftDeleteModel):
    name = models.CharField(max_length=150)
    company_name = models.CharField(max_length=200, blank=True)
    address = models.TextField()
    gst_number = models.CharField(max_length=20, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    state = models.CharField(max_length=100, blank=True)
    state_code = models.CharField(max_length=10, blank=True)
    shipping_address = models.TextField(blank=True)

    def __str__(self) -> str:
        return self.name


class Product(SoftDeleteModel):
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=80, unique=True)
    description = models.TextField(blank=True)
    hsn_code = models.CharField(max_length=20)
    unit = models.CharField(max_length=30, default="Nos")
    default_rate = models.DecimalField(max_digits=12, decimal_places=2)
    tax_percent = models.DecimalField(max_digits=5, decimal_places=2, default=18)
    is_active = models.BooleanField(default=True)

    def __str__(self) -> str:
        return f"{self.name} ({self.sku})"


class DescriptionTemplate(SoftDeleteModel):
    name = models.CharField(max_length=120, unique=True)
    body = models.TextField()
    is_default_terms = models.BooleanField(default=False)

    def __str__(self) -> str:
        return self.name


class NumberingSetting(SoftDeleteModel):
    document_type = models.CharField(max_length=30)
    prefix = models.CharField(max_length=20, default="PB")
    next_number = models.PositiveIntegerField(default=1)
    reset_cycle = models.CharField(max_length=20, default="YEARLY")

    class Meta:
        unique_together = ("document_type", "prefix")

    def __str__(self) -> str:
        return f"{self.document_type} - {self.prefix}"
