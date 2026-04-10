from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings

try:
    from num2words import num2words
except ImportError:  # pragma: no cover
    num2words = None

TWOPLACES = Decimal("0.01")
ITEM_ROW_HEIGHT_MM = Decimal("11.00")
ITEM_BLOCK_HEIGHT_MM = Decimal("78.00")


def _q(value: Decimal) -> Decimal:
    return Decimal(value).quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def _to_decimal(value) -> Decimal:
    return Decimal(str(value or "0"))


def _amount_in_words(amount: Decimal) -> str:
    rupees = int(amount)
    paise = int((amount - Decimal(rupees)) * 100)

    if num2words is None:
        paise_word = "Zero" if paise == 0 else str(paise)
        return f"{rupees} Rupees and {paise_word} Paise Only"

    rupees_words = num2words(rupees, lang="en_IN").replace("-", " ").title()
    paise_words = num2words(paise, lang="en_IN").replace("-", " ").title() if paise > 0 else "Zero"
    return f"{rupees_words} Rupees and {paise_words} Paise Only"


def _compute_line(line: dict) -> dict:
    quantity = _to_decimal(line.get("quantity"))
    unit_price = _to_decimal(line.get("unit_price"))
    gross_value = _q(quantity * unit_price)

    discount = min(_q(_to_decimal(line.get("discount"))), gross_value)
    taxable_value = _q(gross_value - discount)

    tax_percent = _to_decimal(line.get("tax_percent", "18"))
    cgst_rate = _q(tax_percent / Decimal("2"))
    sgst_rate = _q(tax_percent / Decimal("2"))

    cgst_amount = _q(taxable_value * (cgst_rate / Decimal("100")))
    sgst_amount = _q(taxable_value * (sgst_rate / Decimal("100")))
    line_total = _q(taxable_value + cgst_amount + sgst_amount)

    return {
        "sr_no": line.get("sr_no", 1),
        "description": str(line.get("description", "")).strip(),
        "hsn_sac": str(line.get("hsn_sac", "")).strip(),
        "quantity": str(_q(quantity)),
        "unit": str(line.get("unit", "NOS")).strip() or "NOS",
        "unit_price": str(_q(unit_price)),
        "discount": str(discount),
        "tax_percent": str(_q(tax_percent)),
        "cgst_rate": str(cgst_rate),
        "sgst_rate": str(sgst_rate),
        "gross_value": str(gross_value),
        "taxable_value": str(taxable_value),
        "cgst_amount": str(cgst_amount),
        "sgst_amount": str(sgst_amount),
        "line_total": str(line_total),
    }


def _logo_uri() -> str:
    logo_path = (settings.BASE_DIR / "static" / "assets" / "logo.png").resolve()
    return logo_path.as_uri() if logo_path.exists() else ""


def _signature_uri() -> str:
    signature_path = (settings.BASE_DIR / "static" / "assets" / "signature.png").resolve()
    return signature_path.as_uri() if signature_path.exists() else ""


def _normalize_company(raw_company: dict | None) -> dict:
    company = dict(raw_company or {})
    return {
        "name": company.get("name") or "PRISTINE BIOPHARMA",
        "address": company.get("address") or "PATALGANGA COMPLEX B8\nRAIGAD,\nMAHARASHTRA",
        "email": company.get("email") or "sales@pristinebiopharma.com",
        "phone": company.get("phone") or "8691953900",
        "gstin": company.get("gstin") or "27BKOPM0025Q2ZO",
    }


def build_credit_note_payload(payload: dict) -> dict:
    raw_lines = payload.get("lines", [])
    if not raw_lines:
        raw_lines = [
            {
                "sr_no": 1,
                "description": "",
                "hsn_sac": "",
                "quantity": "0",
                "unit": "NOS",
                "unit_price": "0",
                "discount": "0",
                "tax_percent": "18",
            }
        ]

    lines = [_compute_line(line) for line in raw_lines]

    subtotal = _q(sum((_to_decimal(line["gross_value"]) for line in lines), Decimal("0")))
    discount_total = _q(sum((_to_decimal(line["discount"]) for line in lines), Decimal("0")))
    taxable_total = _q(sum((_to_decimal(line["taxable_value"]) for line in lines), Decimal("0")))
    cgst_total = _q(sum((_to_decimal(line["cgst_amount"]) for line in lines), Decimal("0")))
    sgst_total = _q(sum((_to_decimal(line["sgst_amount"]) for line in lines), Decimal("0")))
    tax_total = _q(cgst_total + sgst_total)
    grand_total = _q(sum((_to_decimal(line["line_total"]) for line in lines), Decimal("0")))
    rounded_total = _q(grand_total.quantize(Decimal("1"), rounding=ROUND_HALF_UP))

    quantity_total = _q(sum((_to_decimal(line["quantity"]) for line in lines), Decimal("0")))
    item_spacer_mm = _q(max(ITEM_BLOCK_HEIGHT_MM - (Decimal(len(lines)) * ITEM_ROW_HEIGHT_MM), Decimal("0")))

    tax_rows_map: dict[tuple[str, str, str], dict] = {}
    for line in lines:
        key = (line.get("hsn_sac") or "-", line.get("cgst_rate") or "0.00", line.get("sgst_rate") or "0.00")
        if key not in tax_rows_map:
            tax_rows_map[key] = {
                "hsn_sac": key[0],
                "taxable_value": Decimal("0"),
                "less_discount": Decimal("0"),
                "cgst_rate": key[1],
                "cgst_amount": Decimal("0"),
                "sgst_rate": key[2],
                "sgst_amount": Decimal("0"),
                "total": Decimal("0"),
            }

        tax_rows_map[key]["taxable_value"] += _to_decimal(line["taxable_value"])
        tax_rows_map[key]["less_discount"] += _to_decimal(line["discount"])
        tax_rows_map[key]["cgst_amount"] += _to_decimal(line["cgst_amount"])
        tax_rows_map[key]["sgst_amount"] += _to_decimal(line["sgst_amount"])
        tax_rows_map[key]["total"] += _to_decimal(line["line_total"])

    tax_rows = [
        {
            "hsn_sac": row["hsn_sac"],
            "taxable_value": str(_q(row["taxable_value"])),
            "less_discount": str(_q(row["less_discount"])),
            "cgst_rate": row["cgst_rate"],
            "cgst_amount": str(_q(row["cgst_amount"])),
            "sgst_rate": row["sgst_rate"],
            "sgst_amount": str(_q(row["sgst_amount"])),
            "total": str(_q(row["total"])),
        }
        for row in tax_rows_map.values()
    ]

    if not tax_rows:
        tax_rows = [
            {
                "hsn_sac": "-",
                "taxable_value": "0.00",
                "less_discount": "0.00",
                "cgst_rate": "0.00",
                "cgst_amount": "0.00",
                "sgst_rate": "0.00",
                "sgst_amount": "0.00",
                "total": "0.00",
            }
        ]

    note_type = str(payload.get("note_type") or "credit_note").strip().lower()
    if note_type not in {"credit_note", "debit_note"}:
        note_type = "credit_note"
    note_heading = "Debit Note" if note_type == "debit_note" else "Credit Note"
    note_number_label = "Debit Note No" if note_type == "debit_note" else "Credit Note No"

    return {
        "company": _normalize_company(payload.get("company")),
        "note_type": note_type,
        "note_heading": note_heading,
        "note_number_label": note_number_label,
        "credit_note_no": payload.get("credit_note_no", ""),
        "credit_note_date": payload.get("credit_note_date", ""),
        "invoice_no": payload.get("invoice_no", ""),
        "invoice_date": payload.get("invoice_date", ""),
        "dispatched_through": payload.get("dispatched_through", ""),
        "destination": payload.get("destination", ""),
        "remark_reason": payload.get("remark_reason", ""),
        "bill_to_name": payload.get("bill_to_name", ""),
        "bill_to_address": payload.get("bill_to_address", ""),
        "bill_to_city": payload.get("bill_to_city", ""),
        "bill_to_gstin": payload.get("bill_to_gstin", ""),
        "lines": lines,
        "tax_rows": tax_rows,
        "totals": {
            "subtotal": str(subtotal),
            "discount_total": str(discount_total),
            "taxable_total": str(taxable_total),
            "cgst_total": str(cgst_total),
            "sgst_total": str(sgst_total),
            "tax_total": str(tax_total),
            "grand_total": str(grand_total),
            "rounded_total": str(rounded_total),
            "quantity_total": str(quantity_total),
        },
        "total_amount_words": _amount_in_words(rounded_total),
        "tax_amount_words": _amount_in_words(tax_total),
        "item_spacer_mm": str(item_spacer_mm),
        "footer_note": payload.get("footer_note") or "This is an electronically generated document",
        "authorized_signatory": payload.get("authorized_signatory") or "Authorised Signatory",
        "logo_uri": _logo_uri(),
        "signature_uri": _signature_uri(),
    }
