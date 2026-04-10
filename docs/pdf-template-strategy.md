# PDF Template Strategy

## Engine
- WeasyPrint for professional print fidelity.
- HTML + CSS templates render to A4 PDF.

## Current Template
- `services/fastapi_billing/app/templates/invoice_a4.html`

Includes:
- header with logo placeholder, document type, company details
- buyer and consignee blocks
- line item table with Sr. No., description, qty, HSN, rate, unit, value
- totals block (subtotal, discounts, tax, rounded total)
- amount in words
- notes + terms
- signatory block

## Strategy for Production Branding
- Keep core template generic.
- Support brand tokens (font, colors, logo dimensions) from CompanyProfile.
- Create template packs per client industry while keeping data contract stable.
- Add template versioning (e.g., `template_key`, `template_version`) at document snapshot stage.

## Print Parity Plan
- Use same structural blocks in web preview and PDF template.
- Introduce shared style tokens (`print.css` + frontend preview classes) in phase 2.
