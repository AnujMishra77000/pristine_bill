from rest_framework import viewsets

from apps.accounts.permissions import CanManageBilling, ReadOnlyForAuditor

from .models import CompanyProfile, Customer, DescriptionTemplate, NumberingSetting, Product
from .serializers import (
    CompanyProfileSerializer,
    CustomerSerializer,
    DescriptionTemplateSerializer,
    NumberingSettingSerializer,
    ProductSerializer,
)


class BaseMasterViewSet(viewsets.ModelViewSet):
    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            permissions = [ReadOnlyForAuditor]
        else:
            permissions = [CanManageBilling]
        return [perm() for perm in permissions]

    def perform_destroy(self, instance):
        instance.is_deleted = True
        instance.save(update_fields=["is_deleted", "updated_at"])


class CompanyProfileViewSet(BaseMasterViewSet):
    queryset = CompanyProfile.objects.filter(is_deleted=False)
    serializer_class = CompanyProfileSerializer
    search_fields = ["legal_name", "gst_number", "email"]


class CustomerViewSet(BaseMasterViewSet):
    queryset = Customer.objects.filter(is_deleted=False)
    serializer_class = CustomerSerializer
    search_fields = ["name", "company_name", "gst_number", "phone"]


class ProductViewSet(BaseMasterViewSet):
    queryset = Product.objects.filter(is_deleted=False)
    serializer_class = ProductSerializer
    search_fields = ["name", "sku", "hsn_code"]


class DescriptionTemplateViewSet(BaseMasterViewSet):
    queryset = DescriptionTemplate.objects.filter(is_deleted=False)
    serializer_class = DescriptionTemplateSerializer
    search_fields = ["name"]


class NumberingSettingViewSet(BaseMasterViewSet):
    queryset = NumberingSetting.objects.filter(is_deleted=False)
    serializer_class = NumberingSettingSerializer
    search_fields = ["document_type", "prefix"]
