from django.contrib import admin

from .models import CompanyProfile, Customer, DescriptionTemplate, NumberingSetting, Product


@admin.register(CompanyProfile)
class CompanyProfileAdmin(admin.ModelAdmin):
    list_display = ("legal_name", "gst_number", "state", "is_default", "is_deleted")
    search_fields = ("legal_name", "gst_number", "email")


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "company_name", "state", "phone", "is_deleted")
    search_fields = ("name", "company_name", "gst_number", "phone")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "sku", "hsn_code", "unit", "default_rate", "tax_percent", "is_active")
    search_fields = ("name", "sku", "hsn_code")


@admin.register(DescriptionTemplate)
class DescriptionTemplateAdmin(admin.ModelAdmin):
    list_display = ("name", "is_default_terms", "is_deleted")
    search_fields = ("name",)


@admin.register(NumberingSetting)
class NumberingSettingAdmin(admin.ModelAdmin):
    list_display = ("document_type", "prefix", "next_number", "reset_cycle", "is_deleted")
    search_fields = ("document_type", "prefix")
