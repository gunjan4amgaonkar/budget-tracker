"""Turn messy cell values (dates, amounts, text) from bank statements into clean Python values."""
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

DATE_FORMATS = [
    "%d/%m/%Y", "%d/%m/%y", "%d-%m-%Y", "%d-%m-%y", "%d.%m.%Y", "%d.%m.%y",
    "%d %b %Y", "%d %b %y", "%d-%b-%Y", "%d-%b-%y", "%d/%b/%Y", "%d/%b/%y",
    "%d %B %Y", "%d-%B-%Y", "%Y-%m-%d", "%Y/%m/%d", "%b %d %Y",
]

_TIME_TAIL = re.compile(r"[T\s]+\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(?:[AaPp][Mm])?$")
_DRCR = re.compile(r"(?<![A-Za-z])(dr|cr|debit|credit)(?![A-Za-z])", re.I)
_CURRENCY = re.compile(r"(?i)\b(rs|inr)\b\.?|₹")


def clean_text(value):
    """Cell -> single-line string. Handles None, numbers from Excel and multi-line PDF cells."""
    if value is None:
        return ""
    if isinstance(value, float):
        if value != value:  # NaN
            return ""
        if value.is_integer():
            return str(int(value))
    return re.sub(r"\s+", " ", str(value)).strip()


def parse_date(value):
    """Return a date or None. Day-first, because that is how Indian banks write dates."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    s = str(value).strip()
    if not s:
        return None
    s = _TIME_TAIL.sub("", s)
    s = re.sub(r"\s+", " ", s.replace(",", " ")).strip()
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def parse_amount(value):
    """Return (absolute Decimal | None, flag).

    flag is 'dr' / 'cr' when the cell says so ("349.00 Dr"), 'neg' for -349.00 or (349.00), else None.
    """
    if value is None or isinstance(value, bool):
        return None, None
    if isinstance(value, (int, float, Decimal)):
        if isinstance(value, float) and value != value:
            return None, None
        d = Decimal(str(value))
        return abs(d), ("neg" if d < 0 else None)

    s = str(value).strip()
    if not s:
        return None, None
    flag = None
    m = _DRCR.search(s)
    if m:
        flag = "dr" if m.group(1).lower() in ("dr", "debit") else "cr"
    s = _CURRENCY.sub("", s)
    cleaned = re.sub(r"[^\d.\-()]", "", s)
    negative = "-" in cleaned or ("(" in cleaned and ")" in cleaned)
    digits = re.sub(r"[^\d.]", "", cleaned)
    if not digits or digits == "." or digits.count(".") > 1:
        return None, None
    try:
        number = Decimal(digits)
    except InvalidOperation:
        return None, None
    if flag is None and negative:
        flag = "neg"
    return number, flag
