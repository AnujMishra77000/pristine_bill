from django.http import HttpResponse
from django.template.loader import render_to_string
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .credit_note_serializers import CreditNoteRequestSerializer
from .credit_note_services import build_credit_note_payload


class CreditNotePDFAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CreditNoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        credit_note = build_credit_note_payload(serializer.validated_data)

        try:
            from weasyprint import HTML
        except Exception as exc:  # pragma: no cover
            return Response(
                {"detail": f"PDF engine is not available: {exc}"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        html_content = render_to_string("billing/credit_note_a4.html", {"doc": credit_note})
        pdf_bytes = HTML(string=html_content, base_url=str(request.build_absolute_uri("/"))).write_pdf()

        note_type = str(credit_note.get("note_type") or "credit_note").lower()
        filename_prefix = "DEBIT_NOTE" if note_type == "debit_note" else "CREDIT_NOTE"
        raw_number = str(credit_note.get("credit_note_no") or filename_prefix)
        safe_number = raw_number.replace("/", "-").replace(" ", "_")

        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'inline; filename="{filename_prefix}_{safe_number}.pdf"'
        return response
