"""Entry point: bytes of a statement file -> list of ParsedRow."""
import csv
import io

from .pdf_text import rows_from_text
from .table import rows_to_transactions
from .types import ParseResult, StatementError

TABLE_NOT_FOUND = (
    "I couldn't find a transaction table in this file. Use the statement downloaded from your bank "
    "(CSV, Excel or PDF), not a screenshot or a photo."
)


def _decode(data):
    for enc in ("utf-8-sig", "utf-16", "cp1252", "latin-1"):
        try:
            return data.decode(enc)
        except (UnicodeDecodeError, UnicodeError):
            continue
    return data.decode("latin-1", errors="replace")


def _read_csv(data):
    text = _decode(data)
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    return [row for row in csv.reader(io.StringIO(text), dialect)]


def _read_xlsx(data):
    import openpyxl

    try:
        wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True)
    except Exception:
        raise StatementError("This Excel file could not be opened. Try saving it as .xlsx or CSV.")
    ws = wb.worksheets[0]
    return [list(r) for r in ws.iter_rows(values_only=True)]


def _open_pdf(data, password):
    import pikepdf

    try:
        pdf = pikepdf.open(io.BytesIO(data), password=password or "")
    except pikepdf.PasswordError:
        if password:
            raise StatementError("That PDF password is wrong. Try again.", code="password")
        raise StatementError("This PDF is password protected. Enter its password and upload again.", code="password")
    except pikepdf.PdfError:
        raise StatementError("This PDF could not be read. Download the statement again from your bank.")
    buf = io.BytesIO()
    pdf.save(buf)
    buf.seek(0)
    return buf


def _read_pdf(data, password):
    import pdfplumber

    buf = _open_pdf(data, password)
    table_rows, text_lines = [], []
    with pdfplumber.open(buf) as doc:
        for page in doc.pages:
            for table in page.extract_tables():
                table_rows.extend(table)
            text_lines.extend((page.extract_text() or "").splitlines())
    return table_rows, text_lines


def parse_statement(data, filename, password=None):
    """Parse a bank statement (csv / xlsx / pdf). Raises StatementError with a user-friendly message."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    warnings = []

    if ext in ("csv", "txt"):
        rows = rows_to_transactions(_read_csv(data))
    elif ext in ("xlsx", "xlsm"):
        rows = rows_to_transactions(_read_xlsx(data))
    elif ext == "xls":
        raise StatementError("Old .xls files aren't supported. Open it in Excel and save as .xlsx or CSV.")
    elif ext == "pdf":
        table_rows, text_lines = _read_pdf(data, password)
        rows = rows_to_transactions(table_rows)
        if not rows:
            rows = rows_from_text(text_lines)
            if rows:
                warnings.append(
                    "This PDF has no table lines, so I read it as plain text. "
                    "Please check that money in / money out looks right."
                )
        if not rows and not any(text_lines):
            raise StatementError("This PDF has no readable text (it may be a scanned image). Scanned PDFs aren't supported yet.")
    else:
        raise StatementError("Unsupported file type. Upload a CSV, Excel (.xlsx) or PDF statement.")

    if not rows:
        raise StatementError(TABLE_NOT_FOUND)
    return ParseResult(rows=rows, warnings=warnings)
