from app.schemas.document import DocumentCreateRequest, DocumentPreviewResponse, PricingRequest
from app.services.pricing_engine import compute_pricing


def build_preview(payload: DocumentCreateRequest) -> DocumentPreviewResponse:
    pricing = compute_pricing(
        PricingRequest(
            document_type=payload.document_type,
            tax_mode=payload.tax_mode,
            lines=payload.lines,
            document_discount_type=payload.document_discount_type,
            document_discount_value=payload.document_discount_value,
        )
    )

    return DocumentPreviewResponse(
        serial_number=payload.serial_number,
        document_type=payload.document_type,
        company=payload.company,
        buyer=payload.buyer,
        consignee=payload.consignee,
        metadata=payload.metadata,
        lines=pricing.lines,
        totals=pricing.totals,
        amount_in_words=pricing.amount_in_words,
        notes=payload.notes,
        terms_and_conditions=payload.terms_and_conditions,
    )
