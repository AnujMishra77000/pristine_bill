from rest_framework import serializers

from .models import CompanyProfile, Customer, DescriptionTemplate, NumberingSetting, Product


class CompanyProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyProfile
        fields = "__all__"


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = "__all__"


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = "__all__"


class DescriptionTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DescriptionTemplate
        fields = "__all__"


class NumberingSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = NumberingSetting
        fields = "__all__"
