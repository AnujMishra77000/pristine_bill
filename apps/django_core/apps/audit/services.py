from typing import Any

from .models import AuditLog


def write_audit_event(
    *,
    actor,
    action: str,
    entity_type: str,
    entity_id: str,
    before_data: dict[str, Any] | None = None,
    after_data: dict[str, Any] | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        before_data=before_data or {},
        after_data=after_data or {},
        metadata=metadata or {},
    )
