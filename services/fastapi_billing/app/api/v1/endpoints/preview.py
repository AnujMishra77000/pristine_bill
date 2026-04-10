from fastapi import APIRouter

from app.schemas.document import DocumentCreateRequest, DocumentPreviewResponse
from app.services.document_service import build_preview

router = APIRouter()


@router.post("/document", response_model=DocumentPreviewResponse)
async def preview_document(payload: DocumentCreateRequest) -> DocumentPreviewResponse:
    return build_preview(payload)
