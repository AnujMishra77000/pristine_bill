from apps.billing.models import DocumentType


def test_document_type_choices_available() -> None:
    assert DocumentType.TAX_INVOICE in DocumentType.values
    assert DocumentType.PURCHASE_ORDER in DocumentType.values
    assert DocumentType.QUOTATION in DocumentType.values
