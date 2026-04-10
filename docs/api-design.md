# API Design

## API Domains
- `Django API` (`/api/v1/*`): CRUD for masters, document lifecycle, audit query.
- `FastAPI` (`/api/v1/*`): pricing engine, preview composition, PDF generation.

## Authentication Strategy
- Session auth for internal admin panel users.
- JWT (phase 2) for SPA and external integration clients.
- Role checks via Django permission classes and mirrored policy in FastAPI gateway.

## Django Endpoints (Current Scaffold)

## Documents
- `GET /api/v1/documents/` list with search/filter/order
- `POST /api/v1/documents/` create document with lines
- `GET /api/v1/documents/{id}/` detail
- `PATCH /api/v1/documents/{id}/` update draft
- `DELETE /api/v1/documents/{id}/` soft delete
- `POST /api/v1/documents/{id}/finalize/`
- `POST /api/v1/documents/{id}/duplicate/`
- `POST /api/v1/documents/{id}/convert_to_invoice/`
- `GET /api/v1/documents/{id}/history/`

## Masters
- `GET/POST/PATCH/DELETE /api/v1/masters/company/`
- `GET/POST/PATCH/DELETE /api/v1/masters/customers/`
- `GET/POST/PATCH/DELETE /api/v1/masters/products/`
- `GET/POST/PATCH/DELETE /api/v1/masters/templates/`
- `GET/POST/PATCH/DELETE /api/v1/masters/numbering/`

## Audit
- `GET /api/v1/audit-logs/`

## FastAPI Endpoints

## Pricing Engine
- `POST /api/v1/pricing/calculate`
- Input: document type, tax mode, line items, doc-level discount
- Output: computed lines + subtotal/discount/tax/grand/rounded + amount words

## Preview Engine
- `POST /api/v1/preview/document`
- Output: full preview-ready payload for browser print and PDF

## PDF Generation
- `POST /api/v1/documents/generate-pdf`
- Output: downloadable A4 PDF

## Lifecycle Placeholders
- `POST /api/v1/documents/save-draft`
- `POST /api/v1/documents/finalize`

## Validation and Error Contracts
- Pydantic schema validation in FastAPI for strict payload typing.
- DRF serializer validation in Django for persistence.
- Structured errors:
  - `400` validation
  - `401` unauthenticated
  - `403` role denied
  - `404` missing record
  - `409` numbering conflicts (future)
  - `500` internal
