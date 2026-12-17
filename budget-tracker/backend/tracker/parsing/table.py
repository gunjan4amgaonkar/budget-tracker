"""Find the transaction table inside raw rows (CSV / Excel / PDF tables) and turn it into ParsedRow objects."""
import re

from .normalize import clean_text, parse_amount, parse_date
from .types import ParsedRow

# Header names different banks use for the same thing. Matching ignores case, spaces and punctuation.
SYNONYMS = {
    "date": ["transaction date", "txn date", "tran date", "trans date", "date", "posting date", "value date"],
    "description": ["narration", "description", "particulars", "transaction details", "details",
                    "transaction remarks", "remarks", "transaction description"],
    "debit": ["withdrawal amt", "withdrawal amount", "withdrawals", "withdrawal", "debit amount", "debit", "debits"],
    "credit": ["deposit amt", "deposit amount", "deposits", "deposit", "credit amount", "credit", "credits"],
    "amount": ["amount", "transaction amount", "amount inr"],
    "type": ["type", "dr/cr", "cr/dr", "debit/credit", "transaction type"],
    "balance": ["closing balance", "balance", "running balance", "available balance", "balance inr"],
    "reference": ["chq/ref no", "ref no", "reference no", "reference", "cheque no", "ref/cheque no", "utr", "transaction id"],
}
FIELD_ORDER = ["date", "description", "debit", "credit", "amount", "type", "balance", "reference"]


def norm_header(value):
    return re.sub(r"[^a-z0-9]", "", str(value or "").lower())


_NORM = {f: [norm_header(s) for s in names] for f, names in SYNONYMS.items()}

_JUNK = re.compile(
    r"total|opening balance|closing balance|statement|page \d|generated|summary|brought forward|carried forward",
    re.I,
)


def map_columns(cells):
    """Return {field: column index} for a header row. Exact matches first, then 'contains' matches."""
    headers = [norm_header(c) for c in cells]
    mapping, used = {}, set()
    for field in FIELD_ORDER:
        for syn in _NORM[field]:
            hit = next((i for i, h in enumerate(headers) if h and i not in used and h == syn), None)
            if hit is not None:
                mapping[field] = hit
                used.add(hit)
                break
    for field in FIELD_ORDER:
        if field in mapping:
            continue
        for syn in _NORM[field]:
            if len(syn) < 4:
                continue
            hit = next((i for i, h in enumerate(headers) if i not in used and syn in h), None)
            if hit is not None:
                mapping[field] = hit
                used.add(hit)
                break
    return mapping


def is_header(cells):
    mapping = map_columns(cells)
    has_money = any(k in mapping for k in ("debit", "credit", "amount"))
    return "date" in mapping and has_money and not any(parse_date(c) for c in cells)


def _cell(row, idx):
    if idx is None or idx >= len(row):
        return None
    return row[idx]


def _direction_from_text(text):
    t = text.lower()
    if re.search(r"(?<![a-z])(dr|debit|withdraw\w*)(?![a-z])", t):
        return "debit"
    if re.search(r"(?<![a-z])(cr|credit|deposit\w*)(?![a-z])", t):
        return "credit"
    return None


def rows_to_transactions(rows):
    """rows: list of lists of cell values. Returns list[ParsedRow] (empty if no transaction table found)."""
    mapping = None
    start = None
    for i, row in enumerate(rows):
        if is_header(row):
            mapping, start = map_columns(row), i
            break
    if mapping is None:
        return []

    g = mapping.get
    out = []
    for row in rows[start + 1:]:
        if is_header(row):  # header repeated on every PDF page
            continue
        d = parse_date(_cell(row, g("date")))
        if d is None:
            # Long narrations wrap onto the next line with nothing else filled in.
            text = clean_text(_cell(row, g("description")))
            others_empty = all(not clean_text(c) for j, c in enumerate(row) if j != g("description"))
            if out and text and others_empty and not _JUNK.search(text):
                out[-1].description = f"{out[-1].description} {text}".strip()
            continue

        description = clean_text(_cell(row, g("description")))
        reference = clean_text(_cell(row, g("reference")))
        balance, _ = parse_amount(_cell(row, g("balance")))

        amount, direction = None, None
        if "debit" in mapping or "credit" in mapping:
            debit, _ = parse_amount(_cell(row, g("debit")))
            credit, _ = parse_amount(_cell(row, g("credit")))
            if debit and debit > 0:
                amount, direction = debit, "debit"
            elif credit and credit > 0:
                amount, direction = credit, "credit"
        if amount is None and "amount" in mapping:
            value, flag = parse_amount(_cell(row, g("amount")))
            if value and value > 0:
                amount = value
                direction = _direction_from_text(clean_text(_cell(row, g("type")))) if "type" in mapping else None
                if direction is None:
                    direction = {"dr": "debit", "cr": "credit", "neg": "debit"}.get(flag, "credit")
        if amount is None:
            continue  # opening-balance lines and other rows without a transaction amount

        out.append(ParsedRow(d, description, amount, direction, balance, reference))
    return out
