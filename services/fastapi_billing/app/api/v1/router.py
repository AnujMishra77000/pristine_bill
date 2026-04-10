from fastapi import APIRouter

from app.api.v1.endpoints import documents, preview, pricing

api_router = APIRouter()
api_router.include_router(pricing.router, prefix="/pricing", tags=["pricing"])
api_router.include_router(preview.router, prefix="/preview", tags=["preview"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
