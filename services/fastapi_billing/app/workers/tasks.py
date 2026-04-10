from app.schemas.document import DocumentPreviewResponse
from app.services.pdf_service import generate_pdf_bytes
from app.workers.celery_app import celery_app


@celery_app.task(name="generate_document_pdf")
def generate_document_pdf(payload: dict) -> int:
    preview = DocumentPreviewResponse.model_validate(payload)
    pdf_bytes = generate_pdf_bytes(preview)
    return len(pdf_bytes)
