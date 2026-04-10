from django.contrib import admin

from .models import Document, DocumentHistory, DocumentLine, RevenueRecord, SavedBill


class DocumentLineInline(admin.TabularInline):
    model = DocumentLine
    extra = 0


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ("serial_number", "document_type", "status", "buyer", "grand_total", "created_at")
    list_filter = ("document_type", "status", "tax_mode")
    search_fields = ("serial_number", "po_number", "buyer__name")
    inlines = [DocumentLineInline]


@admin.register(DocumentHistory)
class DocumentHistoryAdmin(admin.ModelAdmin):
    list_display = ("document", "action", "action_by", "created_at")
    search_fields = ("document__serial_number", "action")


@admin.register(SavedBill)
class SavedBillAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "document_type",
        "serial_number",
        "client_name",
        "client_gst_number",
        "billing_amount",
        "created_at",
    )
    list_filter = ("document_type", "created_at")
    search_fields = ("serial_number", "client_name", "client_gst_number")
    readonly_fields = ("created_at", "updated_at")


@admin.register(RevenueRecord)
class RevenueRecordAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "saved_bill",
        "client_name",
        "client_gst_number",
        "product_cost",
        "gst_amount",
        "other_expenses",
        "actual_cost",
        "profit_amount",
        "created_at",
    )
    list_filter = ("created_at",)
    search_fields = ("saved_bill__serial_number", "client_name", "client_gst_number")
    readonly_fields = ("created_at", "updated_at")
