from django.contrib.auth.models import AbstractUser
from django.db import models

from pristine_billing.models import TimeStampedModel


class UserRole(models.TextChoices):
    ADMIN = "ADMIN", "Admin"
    BILLING_MANAGER = "BILLING_MANAGER", "Billing Manager"
    SALES_EXECUTIVE = "SALES_EXECUTIVE", "Sales Executive"
    AUDITOR = "AUDITOR", "Auditor"
    VIEWER = "VIEWER", "Viewer"


class User(AbstractUser, TimeStampedModel):
    role = models.CharField(max_length=30, choices=UserRole.choices, default=UserRole.SALES_EXECUTIVE)
    phone = models.CharField(max_length=20, blank=True)
    is_active_employee = models.BooleanField(default=True)

    def __str__(self) -> str:
        return f"{self.username} ({self.role})"
