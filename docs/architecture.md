# Project Architecture

## 1. System Overview
PristineBio Pharma Billing Center is designed as a modular, production-ready billing platform with clear separation between:

- `Django Core`: identity, admin operations, masters, persistent document storage, audit logs, RBAC.
- `FastAPI Billing`: high-performance pricing/tax computation, document preview, PDF rendering APIs.
- `React Frontend`: operator UI for dashboard, document creation, masters, and preview.
- `PostgreSQL`: normalized transactional source of truth.
- `Redis + Celery`: asynchronous workflows (PDF generation, future email queue, scheduled jobs).

This split enables future white-label resale and multi-client customization without rewriting core billing logic.

## 2. Monorepo Structure

```text
pristine_bill/
  apps/
    django_core/
      config/
      apps/
        accounts/
        masters/
        billing/
        audit/
  services/
    fastapi_billing/
      app/
        api/v1/endpoints/
        schemas/
        services/
        templates/
        workers/
  frontend/
    src/
      layouts/
      pages/
      features/
      components/
  infra/docker/
  docs/
  tests/
```

## 3. Backend Module Structure

### Django (`apps/django_core`)
- `accounts`: custom user model, role metadata, permission classes.
- `masters`: company profile, customer, product, notes templates, numbering settings.
- `billing`: document entities, line items, lifecycle services (finalize, duplicate, quote->invoice).
- `audit`: immutable activity logs for governance and compliance.
- `config`: settings, API router, celery bootstrap.

### FastAPI (`services/fastapi_billing`)
- `schemas`: request/response contracts for pricing/document APIs.
- `services/pricing_engine.py`: tax + discount engine.
- `services/document_service.py`: preview object builder.
- `services/pdf_service.py`: Jinja + WeasyPrint rendering path.
- `api/v1/endpoints`: pricing, preview, PDF generation endpoints.
- `workers`: async task hooks for PDF generation.

## 4. Frontend Page Structure

- `/` Dashboard
- `/documents/PURCHASE_ORDER` Purchase Order creator
- `/documents/TAX_INVOICE` Tax Invoice creator
- `/documents/QUOTATION` Quotation creator
- `/masters` Master data entry hub

### Frontend feature layers
- `layouts/AppLayout`: app shell and navigation.
- `pages/*`: route-level screens.
- `features/dashboard`: metrics, recent docs, activity feed.
- `features/documents`: smart editable line-item table, autosave logic.
- `components/*`: reusable UI cards and visual blocks.

## 5. Service Interaction Flow

1. User opens document editor in React.
2. React sends payload to FastAPI `/pricing/calculate` for live totals.
3. On save/finalize, Django persists source document and audit trail.
4. On preview/export, FastAPI builds preview + WeasyPrint PDF.
5. Heavy PDF jobs can be queued via Celery on Redis.

## 6. Non-Functional Design Choices
- Modular app boundaries for testability and future pluginization.
- Soft delete on business records to preserve data lineage.
- Role-based permissions enforced at API layer.
- Audit log model for sensitive operations.
- Containerized deployment and environment-driven configuration.
- Code is structured to extend to tenant-aware models in phase 2.
