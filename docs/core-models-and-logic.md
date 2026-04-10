# Core Models, Schemas, and Invoice Logic

## Django Core Models
- `accounts.User`: role-aware user model
- `masters.CompanyProfile`: legal details, GST, bank + branding
- `masters.Customer`: buyer/consignee master
- `masters.Product`: HSN/rate/tax master for autocomplete
- `masters.DescriptionTemplate`: reusable notes/terms
- `masters.NumberingSetting`: serial rules
- `billing.Document`: PO/Invoice/Quotation header + totals
- `billing.DocumentLine`: line-level pricing/tax data
- `billing.DocumentHistory`: state transitions and snapshots
- `audit.AuditLog`: immutable action logs

## Sample Serializers
- `apps/django_core/apps/masters/serializers.py`
- `apps/django_core/apps/billing/serializers.py`
- `apps/django_core/apps/audit/serializers.py`
- `apps/django_core/apps/accounts/serializers.py`

## FastAPI Schemas
- `services/fastapi_billing/app/schemas/document.py`
- `services/fastapi_billing/app/schemas/common.py`

These represent:
- buyer/company payload shape
- document metadata
- line item pricing inputs
- computed totals and amount-in-words response

## Sample Invoice Generation Logic
Implemented in:
- `services/fastapi_billing/app/services/pricing_engine.py`
- `services/fastapi_billing/app/services/document_service.py`

Logic supported:
- item-level flat or percentage discount
- document-level flat or percentage discount (pro-rata allocation)
- GST tax calculation by line
- CGST+SGST split for intra-state
- IGST for inter-state
- subtotal, discount total, tax total, grand total, rounded total
- amount in words generation
