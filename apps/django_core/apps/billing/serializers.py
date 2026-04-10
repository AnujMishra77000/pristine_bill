from rest_framework import serializers

from .models import Document, DocumentHistory, DocumentLine


class DocumentLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentLine
        exclude = ["is_deleted", "deleted_at"]


class DocumentSerializer(serializers.ModelSerializer):
    lines = DocumentLineSerializer(many=True)

    class Meta:
        model = Document
        exclude = ["is_deleted", "deleted_at"]

    def create(self, validated_data):
        lines_data = validated_data.pop("lines", [])
        document = Document.objects.create(**validated_data)
        DocumentLine.objects.bulk_create([
            DocumentLine(document=document, **line_data) for line_data in lines_data
        ])
        return document


class DocumentHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentHistory
        fields = "__all__"
