from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings

try:
    from num2words import num2words
except ImportError:  # pragma: no cover
    num2words = None

TWOPLACES = Decimal("0.01")
ITEMS_PER_PAGE = 5
ITEMS_PER_PAGE_MULTI_EMAIL = 4
ITEM_ROW_HEIGHT_MM = Decimal("8.90")
LAST_PAGE_SPACER_BOOST_MM = {
    "normal": Decimal("10.00"),
    "cozy": Decimal("8.00"),
    "compact": Decimal("6.00"),
    "dense": Decimal("4.00"),
}


DOCUMENT_TITLES = {
    "TAX_INVOICE": "Invoice Bill",
    "PURCHASE_ORDER": "Purchase Order",
    "QUOTATION": "Quotation",
}


def _q(value: Decimal) -> Decimal:
    return Decimal(value).quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def _to_decimal(value) -> Decimal:
    return Decimal(str(value or "0"))


PARTY_FIELDS = [
    "name",
    "company_name",
    "address",
    "gst_number",
    "city",
    "phone",
    "email",
    "state",
    "state_code",
    "pincode",
]


def _empty_party() -> dict:
    return {field: "" for field in PARTY_FIELDS}


def _normalize_party(raw_party: dict | None) -> dict | None:
    if not raw_party:
        return None

    normalized: dict[str, str] = {}
    has_any_value = False

    for field in PARTY_FIELDS:
        value = str(raw_party.get(field, "") if isinstance(raw_party, dict) else "").strip()
        normalized[field] = value
        if value:
            has_any_value = True

    return normalized if has_any_value else None


def _line_compute(line: dict) -> dict:
    qty = _to_decimal(line.get("quantity"))
    rate = _to_decimal(line.get("rate"))
    base_value = _q(qty * rate)

    discount_type = str(line.get("discount_type", "FLAT") or "FLAT").upper()
    discount_value = max(_to_decimal(line.get("discount_value")), Decimal("0.00"))

    if discount_type == "PERCENT":
        discount_percent = min(discount_value, Decimal("100.00"))
        unit_discount = rate * (discount_percent / Decimal("100"))
    else:
        # Flat discount is applied per-unit so discount always derives from current rate.
        unit_discount = min(discount_value, rate)

    discount_amount = _q(unit_discount * qty)
    discount_amount = min(discount_amount, base_value)

    if base_value > 0:
        discount_percent_effective = _q((discount_amount / base_value) * Decimal("100"))
    else:
        discount_percent_effective = Decimal("0.00")

    taxable_value = _q(base_value - discount_amount)

    tax_percent = _to_decimal(line.get("tax_percent", "18"))
    tax_amount = _q(taxable_value * (tax_percent / Decimal("100")))
    line_total = _q(taxable_value + tax_amount)

    enriched = dict(line)
    enriched.update(
        {
            "base_value": str(base_value),
            "discount_amount": str(discount_amount),
            "discount_percent_effective": str(discount_percent_effective),
            "taxable_value": str(taxable_value),
            "tax_amount": str(tax_amount),
            "line_total": str(line_total),
        }
    )
    return enriched


def _apply_document_discount(lines: list[dict], discount_type: str, discount_value: Decimal) -> tuple[list[dict], Decimal]:
    if not lines:
        return lines, Decimal("0.00")

    subtotal_taxable = sum((_to_decimal(line["taxable_value"]) for line in lines), Decimal("0.00"))
    if subtotal_taxable <= 0:
        return lines, Decimal("0.00")

    if discount_type == "PERCENT":
        total_discount = _q(subtotal_taxable * (discount_value / Decimal("100")))
    else:
        total_discount = _q(discount_value)

    total_discount = min(total_discount, subtotal_taxable)

    updated_lines: list[dict] = []
    running_allocated = Decimal("0.00")

    for index, line in enumerate(lines):
        taxable_value = _to_decimal(line["taxable_value"])

        if index == len(lines) - 1:
            allocated = _q(total_discount - running_allocated)
        else:
            ratio = taxable_value / subtotal_taxable if subtotal_taxable > 0 else Decimal("0")
            allocated = _q(total_discount * ratio)
            running_allocated += allocated

        adjusted_taxable = _q(max(taxable_value - allocated, Decimal("0.00")))
        tax_percent = _to_decimal(line.get("tax_percent", "18"))
        adjusted_tax = _q(adjusted_taxable * (tax_percent / Decimal("100")))
        adjusted_total = _q(adjusted_taxable + adjusted_tax)

        next_line = dict(line)
        next_line.update(
            {
                "taxable_value": str(adjusted_taxable),
                "tax_amount": str(adjusted_tax),
                "line_total": str(adjusted_total),
            }
        )
        updated_lines.append(next_line)

    return updated_lines, total_discount


def _resolve_gst_percent(payload: dict, lines: list[dict]) -> Decimal:
    payload_percent = payload.get("gst_percent")
    if payload_percent is not None:
        value = _to_decimal(payload_percent)
        return _q(max(value, Decimal("0.00")))

    for line in lines:
        line_percent = _to_decimal(line.get("tax_percent", "0"))
        if line_percent > 0:
            return _q(line_percent)

    return Decimal("18.00")


def _apply_document_level_tax(lines: list[dict], gst_percent: Decimal) -> tuple[list[dict], Decimal]:
    if not lines:
        return lines, Decimal("0.00")

    normalized_percent = _q(max(gst_percent, Decimal("0.00")))
    subtotal_taxable = _q(sum((_to_decimal(line.get("taxable_value", "0")) for line in lines), Decimal("0.00")))

    if subtotal_taxable <= 0 or normalized_percent <= 0:
        updated_lines = []
        for line in lines:
            taxable_value = _q(_to_decimal(line.get("taxable_value", "0")))
            next_line = dict(line)
            next_line.update(
                {
                    "tax_percent": str(normalized_percent),
                    "tax_amount": "0.00",
                    "line_total": str(taxable_value),
                }
            )
            updated_lines.append(next_line)
        return updated_lines, Decimal("0.00")

    total_tax = _q(subtotal_taxable * (normalized_percent / Decimal("100")))

    taxable_indices = [index for index, line in enumerate(lines) if _to_decimal(line.get("taxable_value", "0")) > 0]
    if not taxable_indices:
        return lines, Decimal("0.00")

    last_taxable_index = taxable_indices[-1]
    running_allocated = Decimal("0.00")

    updated_lines: list[dict] = []
    for index, line in enumerate(lines):
        taxable_value = _q(_to_decimal(line.get("taxable_value", "0")))

        if taxable_value <= 0:
            allocated_tax = Decimal("0.00")
        elif index == last_taxable_index:
            allocated_tax = _q(total_tax - running_allocated)
        else:
            ratio = taxable_value / subtotal_taxable
            allocated_tax = _q(total_tax * ratio)
            running_allocated += allocated_tax

        line_total = _q(taxable_value + allocated_tax)

        next_line = dict(line)
        next_line.update(
            {
                "tax_percent": str(normalized_percent),
                "tax_amount": str(allocated_tax),
                "line_total": str(line_total),
            }
        )
        updated_lines.append(next_line)

    return updated_lines, total_tax


def _amount_in_words(amount: Decimal) -> str:
    rupees = int(amount)
    paise = int((amount - Decimal(rupees)) * 100)

    if num2words is None:
        return f"{rupees} Rupees and {paise:02d} Paise Only"

    words = num2words(rupees, lang="en_IN").replace("-", " ").title()
    return f"{words} Rupees and {paise:02d} Paise Only"


def _logo_assets() -> tuple[str, str]:
    logo_path = (settings.BASE_DIR / "static" / "assets" / "logo.png").resolve()
    logo_uri = logo_path.as_uri() if logo_path.exists() else ""
    logo_url = f"{settings.STATIC_URL}assets/logo.png"
    return logo_uri, logo_url


def _document_discount_label(total_discount: Decimal, subtotal: Decimal) -> str:
    if total_discount <= 0 or subtotal <= 0:
        return ""
    effective_percent = _q((total_discount / subtotal) * Decimal("100"))
    return f"{effective_percent}%"


def _build_calculation_breakdown(
    *,
    subtotal: Decimal,
    total_discount: Decimal,
    net_after_discount: Decimal,
    gst_percent: Decimal,
    tax_total: Decimal,
    grand_total: Decimal,
    round_off: Decimal,
    rounded_total: Decimal,
) -> list[dict]:
    discount_percent = Decimal("0.00")
    if subtotal > 0 and total_discount > 0:
        discount_percent = _q((total_discount / subtotal) * Decimal("100"))

    return [
        {
            "step": 1,
            "label": "Business Valuation (Subtotal)",
            "expression": "Sum of all line values",
            "value": str(subtotal),
        },
        {
            "step": 2,
            "label": f"Discount ({discount_percent}%)",
            "expression": f"{subtotal} x {discount_percent}%",
            "value": str(_q(-total_discount)) if total_discount > 0 else "0.00",
        },
        {
            "step": 3,
            "label": "Net Amount",
            "expression": f"{subtotal} - {total_discount}",
            "value": str(net_after_discount),
        },
        {
            "step": 4,
            "label": f"GST ({gst_percent}%)",
            "expression": f"{net_after_discount} x {gst_percent}%",
            "value": str(tax_total),
        },
        {
            "step": 5,
            "label": "Gross Total",
            "expression": f"{net_after_discount} + {tax_total}",
            "value": str(grand_total),
        },
        {
            "step": 6,
            "label": "Round Off",
            "expression": "Adjusted to nearest rupee",
            "value": str(round_off),
        },
        {
            "step": 7,
            "label": "Final Total",
            "expression": f"{grand_total} + {round_off}",
            "value": str(rounded_total),
        },
    ]


def _wrap_text_by_words(value: str, words_per_line: int = 6) -> str:
    words = str(value or "").split()
    if words_per_line <= 0 or not words:
        return str(value or "")
    return "\n".join(" ".join(words[idx : idx + words_per_line]) for idx in range(0, len(words), words_per_line))


def _normalize_company(raw_company: dict) -> dict:
    company = dict(raw_company or {})

    incoming_emails = company.get("emails", [])
    emails: list[str] = []
    if isinstance(incoming_emails, list):
        emails = [str(item).strip() for item in incoming_emails if str(item).strip()]

    legacy_email = str(company.get("email", "")).strip()
    if legacy_email and not emails:
        emails = [piece.strip() for piece in legacy_email.split(",") if piece.strip()]

    company["emails"] = emails
    company["email"] = emails[0] if emails else legacy_email
    company["city"] = str(company.get("city", "")).strip()
    company["state"] = str(company.get("state", "")).strip()
    company["contact"] = str(company.get("contact", "") or company.get("phone", "")).strip()
    company["address_wrapped"] = _wrap_text_by_words(company.get("address", ""), words_per_line=6)
    return company


def _ship_to_metadata(raw_ship_to_type: str | None) -> tuple[str, str]:
    normalized = str(raw_ship_to_type or "CONSIGNEE").upper()
    if normalized not in {"CONSIGNEE", "BILLER"}:
        normalized = "CONSIGNEE"
    label = "Biller" if normalized == "BILLER" else "Consignee"
    return normalized, label


def _is_blank_document(raw_lines: list[dict]) -> bool:
    if not raw_lines:
        return True

    for line in raw_lines:
        item_description = str(line.get("item_description", "")).strip()
        hsn_code = str(line.get("hsn_code", "")).strip()
        rate = _to_decimal(line.get("rate", "0"))
        quantity = _to_decimal(line.get("quantity", "0"))

        # Default empty row in UI usually comes as quantity=1 and rate=0 without description.
        if item_description or hsn_code or rate > 0 or quantity not in {Decimal("0"), Decimal("1")}:
            return False

    return True


def _chunk_lines(lines: list[dict], page_size: int) -> list[list[dict]]:
    if not lines:
        return [[]]
    return [lines[index : index + page_size] for index in range(0, len(lines), page_size)]


def _build_page_rows(lines: list[dict]) -> list[dict]:
    rows: list[dict] = []
    for line in lines:
        row = dict(line)
        row["is_placeholder"] = False
        rows.append(row)
    return rows


def _page_spacer_height_mm(row_count: int, page_size: int) -> Decimal:
    missing_rows = max(page_size - row_count, 0)
    return _q(Decimal(missing_rows) * ITEM_ROW_HEIGHT_MM)


def _resolve_items_per_page(company: dict) -> int:
    if not isinstance(company, dict):
        return ITEMS_PER_PAGE

    emails = company.get("emails") or []
    if not isinstance(emails, list):
        return ITEMS_PER_PAGE

    email_count = len([entry for entry in emails if str(entry).strip()])
    if email_count >= 2:
        return ITEMS_PER_PAGE_MULTI_EMAIL

    return ITEMS_PER_PAGE


def _build_item_pages(lines: list[dict], is_blank_document: bool, page_size: int = ITEMS_PER_PAGE) -> list[dict]:
    visible_lines = [] if is_blank_document else lines
    chunks = _chunk_lines(visible_lines, page_size)

    pages: list[dict] = []
    for index, chunk in enumerate(chunks):
        rows = _build_page_rows(chunk)
        pages.append(
            {
                "page_number": index + 1,
                "rows": rows,
                "spacer_mm": str(_page_spacer_height_mm(len(rows), page_size)),
                "is_last": index == len(chunks) - 1,
            }
        )

    return pages


def _spacer_boost_for_layout(layout_density: str) -> Decimal:
    return LAST_PAGE_SPACER_BOOST_MM.get(layout_density, Decimal("10.00"))


def _apply_last_page_spacer_boost(first_page: dict, continuation_pages: list[dict], layout_density: str) -> None:
    boost = _spacer_boost_for_layout(layout_density)

    if continuation_pages:
        last_page = continuation_pages[-1]
        last_page["spacer_mm"] = str(_q(_to_decimal(last_page.get("spacer_mm", "0")) + boost))
        return

    first_page["spacer_mm"] = str(_q(_to_decimal(first_page.get("spacer_mm", "0")) + boost))


def _safe_text_len(value) -> int:
    return len(str(value or "").strip())


def _party_text_load(party: dict | None) -> int:
    if not party:
        return 0

    return sum(_safe_text_len(party.get(field, "")) for field in PARTY_FIELDS)


def _metadata_text_load(metadata: dict | None) -> int:
    if not metadata:
        return 0

    fields = [
        "po_no",
        "po_date",
        "amendment_date",
        "payment_terms",
        "eway_bill_no",
        "vehicle_no",
        "buyer_order_no",
        "delivery_note_date",
        "destination",
        "terms_of_delivery",
    ]
    return sum(_safe_text_len(metadata.get(field, "")) for field in fields)


def _resolve_layout_profile(
    company: dict,
    buyer: dict,
    consignee: dict | None,
    metadata: dict,
    notes: str,
    terms_and_conditions: str,
    total_discount: Decimal,
    line_count: int,
) -> tuple[str, str]:
    score = 0

    emails = company.get("emails", []) if isinstance(company, dict) else []
    if not isinstance(emails, list):
        emails = []
    extra_emails = max(len([entry for entry in emails if str(entry).strip()]) - 1, 0)
    score += min(extra_emails * 2, 6)

    company_address_len = _safe_text_len(company.get("address", ""))
    if company_address_len > 60:
        score += 1
    if company_address_len > 120:
        score += 1

    score += min(_party_text_load(buyer) // 180, 6)
    score += min(_party_text_load(consignee) // 180, 6)
    score += min(_metadata_text_load(metadata) // 130, 5)

    score += min(_safe_text_len(notes) // 140, 4)
    score += min(_safe_text_len(terms_and_conditions) // 140, 4)

    if total_discount > 0:
        score += 1
    if line_count >= 6:
        score += 1
    if line_count >= 7:
        score += 1

    if score >= 15:
        return "dense", "0.88"
    if score >= 11:
        return "compact", "0.92"
    if score >= 7:
        return "cozy", "0.96"
    return "normal", "1.00"


def build_preview_payload(payload: dict) -> dict:
    raw_lines = payload.get("lines", [])
    is_blank_document = _is_blank_document(raw_lines)
    computed_lines = [_line_compute(line) for line in raw_lines]

    subtotal = _q(sum((_to_decimal(line["base_value"]) for line in computed_lines), Decimal("0.00")))
    item_discount_total = _q(sum((_to_decimal(line["discount_amount"]) for line in computed_lines), Decimal("0.00")))

    discount_type = payload.get("document_discount_type", "FLAT")
    discount_value = _to_decimal(payload.get("document_discount_value", "0"))
    discounted_lines, document_discount_total = _apply_document_discount(computed_lines, discount_type, discount_value)

    gst_percent = _resolve_gst_percent(payload, computed_lines)
    taxed_lines, tax_total = _apply_document_level_tax(discounted_lines, gst_percent)

    company = _normalize_company(payload.get("company", {}))
    item_page_size = _resolve_items_per_page(company)
    item_pages = _build_item_pages(taxed_lines, is_blank_document, page_size=item_page_size)
    first_page = item_pages[0] if item_pages else {"page_number": 1, "rows": [], "spacer_mm": str(_q(Decimal("0.00"))), "is_last": True}
    continuation_pages = item_pages[1:]
    has_continuation_pages = len(continuation_pages) > 0

    taxable_total = _q(sum((_to_decimal(line["taxable_value"]) for line in taxed_lines), Decimal("0.00")))

    tax_mode = payload.get("tax_mode", "INTRA_STATE")
    if tax_mode == "INTRA_STATE":
        cgst_total = _q(tax_total / Decimal("2"))
        sgst_total = _q(tax_total / Decimal("2"))
        igst_total = Decimal("0.00")
    else:
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = tax_total

    total_discount = _q(item_discount_total + document_discount_total)
    net_after_discount = _q(subtotal - total_discount)
    grand_total = _q(taxable_total + tax_total)
    rounded_total = _q(grand_total.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    round_off = _q(rounded_total - grand_total)

    logo_uri, logo_url = _logo_assets()
    document_type = payload.get("document_type", "TAX_INVOICE")
    ship_to_type, ship_to_label = _ship_to_metadata(payload.get("ship_to_type"))

    buyer_party = _normalize_party(payload.get("buyer", {}))
    consignee_party = _normalize_party(payload.get("consignee") or None)

    has_buyer = buyer_party is not None
    has_consignee = consignee_party is not None

    buyer = buyer_party or _empty_party()
    consignee = consignee_party if has_consignee else None

    metadata = payload.get("metadata", {})
    notes = payload.get("notes", "")
    terms_and_conditions = payload.get("terms_and_conditions", "")

    layout_density, layout_scale = _resolve_layout_profile(
        company=company,
        buyer=buyer,
        consignee=consignee,
        metadata=metadata,
        notes=notes,
        terms_and_conditions=terms_and_conditions,
        total_discount=total_discount,
        line_count=len(taxed_lines),
    )

    _apply_last_page_spacer_boost(
        first_page=first_page,
        continuation_pages=continuation_pages,
        layout_density=layout_density,
    )

    calculation_breakdown = _build_calculation_breakdown(
        subtotal=subtotal,
        total_discount=total_discount,
        net_after_discount=net_after_discount,
        gst_percent=gst_percent,
        tax_total=tax_total,
        grand_total=grand_total,
        round_off=round_off,
        rounded_total=rounded_total,
    )

    return {
        "document_type": document_type,
        "document_title": DOCUMENT_TITLES.get(document_type, document_type.replace("_", " ").title()),
        "serial_number": payload.get("serial_number", "DRAFT-001"),
        "ship_to_type": ship_to_type,
        "ship_to_label": ship_to_label,
        "has_buyer": has_buyer,
        "has_consignee": has_consignee,
        "gst_percent": str(gst_percent),
        "company": company,
        "buyer": buyer,
        "consignee": consignee,
        "metadata": metadata,
        "lines": taxed_lines,
        "is_blank_document": is_blank_document,
        "items_per_page": item_page_size,
        "first_page_rows": first_page["rows"],
        "first_page_spacer_mm": first_page["spacer_mm"],
        "continuation_pages": continuation_pages,
        "has_continuation_pages": has_continuation_pages,
        "show_totals_on_first_page": not has_continuation_pages,
        "totals": {
            "subtotal": str(subtotal),
            "item_discount_total": str(item_discount_total),
            "document_discount_total": str(document_discount_total),
            "document_discount_label": _document_discount_label(total_discount, subtotal),
            "total_discount": str(total_discount),
            "net_after_discount": str(net_after_discount),
            "taxable_total": str(taxable_total),
            "cgst_total": str(cgst_total),
            "sgst_total": str(sgst_total),
            "igst_total": str(igst_total),
            "tax_total": str(tax_total),
            "grand_total": str(grand_total),
            "round_off": str(round_off),
            "rounded_total": str(rounded_total),
        },
        "amount_in_words": _amount_in_words(rounded_total),
        "notes": notes,
        "terms_and_conditions": terms_and_conditions,
        "logo_uri": logo_uri,
        "logo_url": logo_url,
        "layout_density": layout_density,
        "layout_scale": layout_scale,
        "calculation_breakdown": calculation_breakdown,
    }
