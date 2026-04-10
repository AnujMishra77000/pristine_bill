from rest_framework.permissions import BasePermission


class RolePermission(BasePermission):
    allowed_roles: set[str] = set()

    def has_permission(self, request, view) -> bool:  # type: ignore[override]
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser:
            return True
        if not self.allowed_roles:
            return True
        return user.role in self.allowed_roles


class CanManageBilling(RolePermission):
    allowed_roles = {"ADMIN", "BILLING_MANAGER"}


class CanCreateDocuments(RolePermission):
    allowed_roles = {"ADMIN", "BILLING_MANAGER", "SALES_EXECUTIVE"}


class ReadOnlyForAuditor(RolePermission):
    allowed_roles = {"ADMIN", "BILLING_MANAGER", "AUDITOR", "VIEWER"}
