from django.db import transaction

from apps.audit.services import write_audit_event

from .models import Document, DocumentHistory, DocumentStatus, DocumentType


@transaction.atomic
def finalize_document(*, document: Document, actor) -> Document:
    before = {"status": document.status}
    document.status = DocumentStatus.FINALIZED
    document.save(update_fields=["status", "updated_at"])

    DocumentHistory.objects.create(
        document=document,
        action="FINALIZED",
        action_by=actor,
        snapshot={"status": document.status},
        remarks="Document finalized",
    )

    write_audit_event(
        actor=actor,
        action="DOCUMENT_FINALIZED",
        entity_type="Document",
        entity_id=str(document.id),
        before_data=before,
        after_data={"status": document.status},
    )
    return document


@transaction.atomic
def duplicate_document(*, source: Document, actor) -> Document:
    new_doc = Document.objects.create(
        document_type=source.document_type,
        status=DocumentStatus.DRAFT,
        serial_number=f"{source.serial_number}-DUP",
        company=source.company,
        buyer=source.buyer,
        consignee=source.consignee,
        po_number=source.po_number,
        po_date=source.po_date,
        amendment_date=source.amendment_date,
        eway_bill_number=source.eway_bill_number,
        vehicle_number=source.vehicle_number,
        buyer_order_number=source.buyer_order_number,
        delivery_note_date=source.delivery_note_date,
        destination=source.destination,
        terms_of_delivery=source.terms_of_delivery,
        tax_mode=source.tax_mode,
        subtotal=source.subtotal,
        item_discount_total=source.item_discount_total,
        document_discount_type=source.document_discount_type,
        document_discount_value=source.document_discount_value,
        document_discount_total=source.document_discount_total,
        taxable_total=source.taxable_total,
        cgst_total=source.cgst_total,
        sgst_total=source.sgst_total,
        igst_total=source.igst_total,
        tax_total=source.tax_total,
        grand_total=source.grand_total,
        rounded_total=source.rounded_total,
        amount_in_words=source.amount_in_words,
        notes=source.notes,
        terms_and_conditions=source.terms_and_conditions,
        created_by=actor,
    )

    line_items = [
        line.__class__(
            document=new_doc,
            sr_no=line.sr_no,
            product=line.product,
            item_description=line.item_description,
            quantity=line.quantity,
            hsn_code=line.hsn_code,
            rate=line.rate,
            unit=line.unit,
            discount_type=line.discount_type,
            discount_value=line.discount_value,
            discount_amount=line.discount_amount,
            taxable_value=line.taxable_value,
            tax_percent=line.tax_percent,
            tax_amount=line.tax_amount,
            line_total=line.line_total,
        )
        for line in source.lines.all()
    ]
    source.lines.model.objects.bulk_create(line_items)

    DocumentHistory.objects.create(
        document=new_doc,
        action="DUPLICATED",
        action_by=actor,
        snapshot={"source_document_id": source.id},
        remarks="Document duplicated",
    )
    return new_doc


@transaction.atomic
def convert_quotation_to_invoice(*, quotation: Document, actor) -> Document:
    if quotation.document_type != DocumentType.QUOTATION:
        raise ValueError("Only quotations can be converted to tax invoices")

    invoice = duplicate_document(source=quotation, actor=actor)
    invoice.document_type = DocumentType.TAX_INVOICE
    invoice.serial_number = f"INV-{quotation.serial_number}"
    invoice.save(update_fields=["document_type", "serial_number", "updated_at"])

    DocumentHistory.objects.create(
        document=invoice,
        action="CONVERTED_FROM_QUOTATION",
        action_by=actor,
        snapshot={"quotation_id": quotation.id},
        remarks="Quotation converted to invoice",
    )
    return invoice
