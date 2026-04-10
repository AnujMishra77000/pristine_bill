# Role-Based Authentication and Authorization Flow

## Roles
- `ADMIN`: full access including master settings and user management.
- `BILLING_MANAGER`: manage billing workflows, finalize, masters.
- `SALES_EXECUTIVE`: create/edit drafts, quotations, limited updates.
- `AUDITOR`: read-only access to documents and logs.
- `VIEWER`: limited read-only access.

## Access Pattern
1. User authenticates via Django auth.
2. User role is loaded from `accounts_user.role`.
3. API layer evaluates role with permission classes:
   - `CanManageBilling`
   - `CanCreateDocuments`
   - `ReadOnlyForAuditor`
4. Unauthorized requests return `403`.

## Document Lifecycle Rules
- Draft creation: Sales Executive or above.
- Finalization: Billing Manager or Admin.
- Deletion: soft-delete only; no hard-delete for business records.
- Conversion quotation->invoice: Sales Executive or above, audited.

## Audit and Governance
- Critical actions write to `DocumentHistory` and `AuditLog`.
- History endpoint provides traceability for compliance.
