# PristineBio Pharma Billing Center

Production-grade smart billing platform designed for real business operations and future multi-client resale.

## Stack
- Frontend: React + Tailwind CSS + TypeScript + Vite
- Backend Core: Django + Django Admin + DRF + Celery
- Billing APIs: FastAPI + Pydantic + SQLAlchemy
- Data: PostgreSQL
- Cache/Queue: Redis + Celery
- PDF: WeasyPrint (HTML/CSS to print-ready A4)
- Deployment: Docker + Docker Compose

## Monorepo Layout

```text
pristine_bill/
  apps/
    django_core/
  services/
    fastapi_billing/
  frontend/
  infra/
  docs/
  tests/
```

## Quick Start

1. Copy env file:
```bash
cp .env.example .env
```

2. Build and start:
```bash
docker compose up --build
```

3. Services:
- Django: http://localhost:8000
- FastAPI: http://localhost:8001
- FastAPI docs: http://localhost:8001/docs
- Frontend: http://localhost:5173

4. Django migrations:
```bash
docker compose exec django python manage.py migrate
```

5. Create admin user:
```bash
docker compose exec django python manage.py createsuperuser
```

## Core Product Modules
- Dashboard with quick actions and recent activity
- Document lifecycle: Draft, Finalized, Duplicated, Soft Deleted
- Document types: Purchase Order, Tax Invoice, Quotation
- Masters: Company, Customers, Products, Numbering, Templates
- Pricing engine: item and grand-total discounts, flat + percentage
- Tax engine: CGST/SGST/IGST ready structure
- PDF generation service (sync + async)
- RBAC and audit logging

## Multi-Tenant/Resale Readiness
The architecture is service-oriented and intentionally configurable so the same platform can be reused across multiple business clients by extending tenant boundaries, branding, and policy modules.

See docs:
- [Architecture](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [API Design](docs/api-design.md)
- [RBAC Flow](docs/rbac-flow.md)
- [Roadmap](docs/implementation-roadmap.md)
