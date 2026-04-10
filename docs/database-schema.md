# Database Schema (PostgreSQL)

## Normalization Strategy
- `3NF` for business entities (customer, products, documents, lines).
- Master data separated from transactional documents.
- Document lines stored independently for flexible item expansion and searchability.

## Core Tables

## accounts_user
- `id` PK
- `username`, `email`, `password`, `first_name`, `last_name`
- `role` (ADMIN, BILLING_MANAGER, SALES_EXECUTIVE, AUDITOR, VIEWER)
- `phone`, `is_active_employee`
- `created_at`, `updated_at`

## masters_companyprofile
- `id` PK
- legal + branding fields
- GST/state metadata
- bank details
- logo/signature media references
- soft-delete + timestamps

## masters_customer
- `id` PK
- buyer/consignee identity and compliance fields
- shipping defaults
- soft-delete + timestamps

## masters_product
- `id` PK
- SKU unique
- item description, HSN, unit, default rate, tax percent
- active flag
- soft-delete + timestamps

## masters_descriptiontemplate
- `id` PK
- reusable notes / terms text
- default template flag

## masters_numberingsetting
- `id` PK
- `document_type`, `prefix`, `next_number`, `reset_cycle`
- unique on `(document_type, prefix)`

## billing_document
- `id` PK
- `document_type` (PO/Invoice/Quotation)
- `status` (Draft/Finalized/Cancelled)
- `serial_number` unique
- FK: company, buyer, consignee, created_by
- metadata fields (PO no/date, e-way bill, destination, etc.)
- discount/tax totals + rounded values + words
- notes/terms
- soft-delete + timestamps

## billing_documentline
- `id` PK
- FK: `document_id`
- optional FK: `product_id`
- `sr_no`, description, qty, hsn, rate, unit
- item discount + tax + line totals
- unique `(document_id, sr_no)`
- soft-delete + timestamps

## billing_documenthistory
- `id` PK
- FK: `document_id`, `action_by`
- action name + JSON snapshot
- remarks
- soft-delete + timestamps

## audit_auditlog
- `id` PK
- actor FK
- action, entity_type, entity_id
- before_data JSON, after_data JSON, metadata JSON
- created_at/updated_at

## Relationship Map
- One `CompanyProfile` -> many `Document`
- One `Customer` -> many `Document` as buyer/consignee
- One `Document` -> many `DocumentLine`
- One `Document` -> many `DocumentHistory`
- One `User` -> many `Document` and `AuditLog`
- One `Product` can be referenced by many `DocumentLine`

## Indexing Recommendations
- `billing_document(serial_number)` unique index
- `billing_document(document_type, status, created_at)`
- `billing_document(buyer_id, created_at)`
- `billing_documentline(document_id, sr_no)` unique
- `masters_product(sku)` unique and `masters_product(name)` btree
- GIN index for JSON columns in audit/history for analytics (optional)
