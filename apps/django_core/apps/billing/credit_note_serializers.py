from rest_framework import serializers


class CreditNoteCompanySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    address = serializers.CharField(allow_blank=True, required=False, default="")
    email = serializers.CharField(max_length=150, allow_blank=True, required=False, default="")
    phone = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")
    gstin = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")


class CreditNoteLineSerializer(serializers.Serializer):
    sr_no = serializers.IntegerField(min_value=1)
    description = serializers.CharField(max_length=300)
    hsn_sac = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit = serializers.CharField(max_length=30, allow_blank=True, required=False, default="NOS")
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax_percent = serializers.DecimalField(max_digits=5, decimal_places=2, default=18)


class CreditNoteRequestSerializer(serializers.Serializer):
    company = CreditNoteCompanySerializer(required=False, default=dict)
    note_type = serializers.ChoiceField(choices=["credit_note", "debit_note"], required=False, default="credit_note")

    credit_note_no = serializers.CharField(max_length=50)
    credit_note_date = serializers.CharField(max_length=20)
    invoice_no = serializers.CharField(max_length=50, allow_blank=True, required=False, default="")
    invoice_date = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")

    dispatched_through = serializers.CharField(max_length=120, allow_blank=True, required=False, default="")
    destination = serializers.CharField(max_length=120, allow_blank=True, required=False, default="")
    remark_reason = serializers.CharField(allow_blank=True, required=False, default="")

    bill_to_name = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    bill_to_address = serializers.CharField(allow_blank=True, required=False, default="")
    bill_to_city = serializers.CharField(max_length=120, allow_blank=True, required=False, default="")
    bill_to_gstin = serializers.CharField(max_length=30, allow_blank=True, required=False, default="")

    lines = CreditNoteLineSerializer(many=True)

    footer_note = serializers.CharField(
        max_length=200,
        allow_blank=True,
        required=False,
        default="This is an electronically generated document",
    )
    authorized_signatory = serializers.CharField(max_length=120, allow_blank=True, required=False, default="Authorised Signatory")
