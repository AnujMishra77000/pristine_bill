from decimal import Decimal, ROUND_HALF_UP

try:
    from num2words import num2words
except ImportError:  # pragma: no cover - local fallback when optional dep missing
    num2words = None

from app.schemas.common import MoneyBreakdown
from app.schemas.document import DiscountType, LineComputed, LineInput, PricingRequest, PricingResponse, TaxMode

TWOPLACES = Decimal("0.01")


def _q(value: Decimal) -> Decimal:
    return value.quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def _compute_line(line: LineInput) -> LineComputed:
    base = _q(line.quantity * line.rate)

    if line.discount_type == DiscountType.PERCENT:
        discount_amount = _q(base * (line.discount_value / Decimal("100")))
    else:
        discount_amount = _q(line.discount_value)

    discount_amount = min(discount_amount, base)
    taxable_value = _q(base - discount_amount)
    tax_amount = _q(taxable_value * (line.tax_percent / Decimal("100")))
    line_total = _q(taxable_value + tax_amount)

    return LineComputed(
        **line.model_dump(),
        base_value=base,
        discount_amount=discount_amount,
        taxable_value=taxable_value,
        tax_amount=tax_amount,
        line_total=line_total,
    )


def _apply_document_discount(
    lines: list[LineComputed],
    discount_type: DiscountType,
    discount_value: Decimal,
) -> tuple[list[LineComputed], Decimal]:
    if not lines:
        return lines, Decimal("0.00")

    subtotal_taxable = sum((line.taxable_value for line in lines), Decimal("0.00"))
    if subtotal_taxable <= 0:
        return lines, Decimal("0.00")

    if discount_type == DiscountType.PERCENT:
        doc_discount_total = _q(subtotal_taxable * (discount_value / Decimal("100")))
    else:
        doc_discount_total = _q(discount_value)

    doc_discount_total = min(doc_discount_total, subtotal_taxable)

    updated_lines: list[LineComputed] = []
    running_allocated = Decimal("0.00")

    for idx, line in enumerate(lines):
        if idx == len(lines) - 1:
            allocated = _q(doc_discount_total - running_allocated)
        else:
            ratio = line.taxable_value / subtotal_taxable if subtotal_taxable > 0 else Decimal("0")
            allocated = _q(doc_discount_total * ratio)
            running_allocated += allocated

        new_taxable = _q(max(line.taxable_value - allocated, Decimal("0.00")))
        new_tax = _q(new_taxable * (line.tax_percent / Decimal("100")))
        new_total = _q(new_taxable + new_tax)

        updated_lines.append(
            line.model_copy(
                update={
                    "taxable_value": new_taxable,
                    "tax_amount": new_tax,
                    "line_total": new_total,
                }
            )
        )

    return updated_lines, doc_discount_total


def _amount_in_words(amount: Decimal) -> str:
    integer_part = int(amount)
    paise = int((amount - Decimal(integer_part)) * 100)
    if num2words is None:
        return f"{integer_part} Rupees and {paise:02d} Paise Only"

    words = num2words(integer_part, lang="en_IN").replace("-", " ").title()
    return f"{words} Rupees and {paise:02d} Paise Only"


def compute_pricing(payload: PricingRequest) -> PricingResponse:
    computed_lines = [_compute_line(line) for line in payload.lines]

    subtotal = _q(sum((line.base_value for line in computed_lines), Decimal("0.00")))
    item_discount_total = _q(sum((line.discount_amount for line in computed_lines), Decimal("0.00")))

    lines_after_doc_discount, document_discount_total = _apply_document_discount(
        computed_lines,
        payload.document_discount_type,
        payload.document_discount_value,
    )

    taxable_total = _q(sum((line.taxable_value for line in lines_after_doc_discount), Decimal("0.00")))
    tax_total = _q(sum((line.tax_amount for line in lines_after_doc_discount), Decimal("0.00")))

    if payload.tax_mode == TaxMode.INTRA_STATE:
        cgst_total = _q(tax_total / Decimal("2"))
        sgst_total = _q(tax_total / Decimal("2"))
        igst_total = Decimal("0.00")
    else:
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = tax_total

    grand_total = _q(taxable_total + tax_total)
    rounded_total = _q(grand_total.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

    totals = MoneyBreakdown(
        subtotal=subtotal,
        item_discount_total=item_discount_total,
        document_discount_total=document_discount_total,
        taxable_total=taxable_total,
        cgst_total=cgst_total,
        sgst_total=sgst_total,
        igst_total=igst_total,
        tax_total=tax_total,
        grand_total=grand_total,
        rounded_total=rounded_total,
    )

    return PricingResponse(
        lines=lines_after_doc_discount,
        totals=totals,
        amount_in_words=_amount_in_words(rounded_total),
    )
