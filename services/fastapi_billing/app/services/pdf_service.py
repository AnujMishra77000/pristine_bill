from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from weasyprint import HTML

from app.schemas.document import DocumentPreviewResponse

BASE_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = BASE_DIR / "templates"


def render_html(payload: DocumentPreviewResponse) -> str:
    env = Environment(
        loader=FileSystemLoader(str(TEMPLATE_DIR)),
        autoescape=select_autoescape(["html", "xml"]),
    )
    template = env.get_template("invoice_a4.html")
    return template.render(doc=payload)


def generate_pdf_bytes(payload: DocumentPreviewResponse) -> bytes:
    html_content = render_html(payload)
    return HTML(string=html_content).write_pdf()
