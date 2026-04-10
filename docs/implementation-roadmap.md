# Implementation Roadmap (Phase-by-Phase)

## Phase 1: Foundation (Current)
- Monorepo scaffolding complete
- Dockerized infrastructure (Postgres, Redis, Django, FastAPI, Celery, Frontend)
- Base domain models and APIs scaffolded
- Pricing/tax logic and PDF template skeleton ready
- Dashboard + document editor frontend shell ready

## Phase 2: Core Business Completion
- Wire frontend form state to real APIs
- implement numbering service with race-safe sequence generation
- document autosave + restore (per document type)
- product autocomplete from masters API
- add row-level validation UX and inline totals
- full document metadata forms (PO, delivery, transport)

## Phase 3: Workflow Hardening
- robust finalize lock and immutable snapshots
- quotation -> invoice conversion with cross-reference IDs
- duplicate with controlled field reset strategy
- full-text search and advanced filters
- role matrix expansion and policy tests

## Phase 4: PDF and Print Excellence
- match browser preview and PDF pixel structure
- add professional header/footer variants
- dynamic signature/logo embedding
- configurable terms blocks and legal clauses

## Phase 5: Operations and Scale
- test suite expansion (unit/integration/e2e)
- observability (structured logs, metrics, tracing)
- background jobs for emailing PDFs and scheduled reminders
- tenant isolation model and white-label branding packs
- migration path for multi-client SaaS deployment

## Phase 6: Commercialization for Resale
- tenant onboarding scripts
- license/feature flag model
- client-specific configuration marketplace
- deployment blueprints (single-tenant and multi-tenant)
