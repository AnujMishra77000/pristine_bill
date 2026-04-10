from fastapi import APIRouter

from app.schemas.document import PricingRequest, PricingResponse
from app.services.pricing_engine import compute_pricing

router = APIRouter()


@router.post("/calculate", response_model=PricingResponse)
async def calculate_pricing(payload: PricingRequest) -> PricingResponse:
    return compute_pricing(payload)
