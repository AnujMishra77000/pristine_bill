from fastapi import APIRouter, HTTPException, Response

from app.schemas.document import DocumentCreateRequest
from app.services.document_service import build_preview

router = APIRouter()


@router.post("/generate-pdf")
async def generate_pdf(payload: DocumentCreateRequest) -> Response:
    preview = build_preview(payload)

    try:
        from app.services.pdf_service import generate_pdf_bytes
    except Exception as exc:  # pragma: no cover - dependency/runtime guard
        raise HTTPException(
            status_code=503,
            detail=f"PDF engine unavailable on this environment: {exc}",
        ) from exc

    pdf_bytes = generate_pdf_bytes(preview)
    filename = f"{payload.document_type.value}_{payload.serial_number}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.post("/save-draft")
async def save_draft(_: DocumentCreateRequest) -> dict[str, str]:
    return {"message": "Draft persistence should call Django document repository service."}


@router.post("/finalize")
async def finalize_document(_: DocumentCreateRequest) -> dict[str, str]:
    return {"message": "Finalize flow should lock version and append document history."}
