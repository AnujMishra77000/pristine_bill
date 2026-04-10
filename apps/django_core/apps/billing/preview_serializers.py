from rest_framework import serializers


class PartySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150, allow_blank=True, required=False, default="")
    company_name = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    address = serializers.CharField(allow_blank=True, required=False, default="")
    gst_number = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    city = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    phone = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    email = serializers.EmailField(allow_blank=True, required=False, default="")
    state = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    state_code = serializers.CharField(max_length=32, allow_blank=True, required=False, default="")
    pincode = serializers.CharField(max_length=12, allow_blank=True, required=False, default="")


class CompanySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    address = serializers.CharField(allow_blank=True, required=False, default="")
    email = serializers.CharField(allow_blank=True, required=False, default="")
    emails = serializers.ListField(child=serializers.EmailField(), required=False, default=list)
    gst_number = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    city = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    state = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    contact = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")
    bank_name = serializers.CharField(max_length=150, allow_blank=True, required=False, default="")
    account_number = serializers.CharField(max_length=64, allow_blank=True, required=False, default="")
    ifsc_code = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")


class MetadataSerializer(serializers.Serializer):
    po_no = serializers.CharField(max_length=50, allow_blank=True, required=False, default="")
    po_date = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    amendment_date = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    payment_terms = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    eway_bill_no = serializers.CharField(max_length=50, allow_blank=True, required=False, default="")
    vehicle_no = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")
    buyer_order_no = serializers.CharField(max_length=50, allow_blank=True, required=False, default="")
    delivery_note_date = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    destination = serializers.CharField(max_length=120, allow_blank=True, required=False, default="")
    terms_of_delivery = serializers.CharField(allow_blank=True, required=False, default="")


class LineInputSerializer(serializers.Serializer):
    sr_no = serializers.IntegerField(min_value=1)
    item_description = serializers.CharField(allow_blank=True, required=False, default="")
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2)
    hsn_code = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    rate = serializers.DecimalField(max_digits=12, decimal_places=2)
    unit = serializers.CharField(max_length=20, allow_blank=True, required=False, default="Nos")
    discount_type = serializers.ChoiceField(choices=["FLAT", "PERCENT"], default="FLAT")
    discount_value = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax_percent = serializers.DecimalField(max_digits=5, decimal_places=2, default=18)


class BillingPreviewRequestSerializer(serializers.Serializer):
    document_type = serializers.ChoiceField(choices=["PURCHASE_ORDER", "TAX_INVOICE", "QUOTATION"], default="TAX_INVOICE")
    serial_number = serializers.CharField(max_length=50, allow_blank=True, required=False, default="DRAFT-001")
    tax_mode = serializers.ChoiceField(choices=["INTRA_STATE", "INTER_STATE"], default="INTRA_STATE")
    ship_to_type = serializers.ChoiceField(choices=["CONSIGNEE", "BILLER"], default="CONSIGNEE")
    document_discount_type = serializers.ChoiceField(choices=["FLAT", "PERCENT"], default="FLAT")
    document_discount_value = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    gst_percent = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, default=18)

    company = CompanySerializer(required=False, default=dict)
    buyer = PartySerializer(required=False, default=dict)
    consignee = PartySerializer(required=False, allow_null=True)
    metadata = MetadataSerializer(required=False, default=dict)
    lines = LineInputSerializer(many=True)

    notes = serializers.CharField(required=False, allow_blank=True, default="")
    terms_and_conditions = serializers.CharField(required=False, allow_blank=True, default="")

    save_bill = serializers.BooleanField(required=False, default=False)
    save_client_name = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")

    revenue_product_cost = serializers.DecimalField(max_digits=14, decimal_places=2, required=False, allow_null=True, default=None)
    revenue_actual_cost = serializers.DecimalField(max_digits=14, decimal_places=2, required=False, default=0)
    revenue_other_expenses = serializers.DecimalField(max_digits=14, decimal_places=2, required=False, default=0)
