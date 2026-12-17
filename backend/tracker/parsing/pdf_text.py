"""Fallback for PDFs without table lines: read the text line by line.

Most such statements print one amount plus the running balance. Whether money went out or came in is then
worked out from how the balance changed from the previous row.
"""
import re
from decimal import Decimal

from .normalize import parse_amount, parse_date
from .types import ParsedRow

_DATE = r"\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{1,2}[ \-][A-Za-z]{3}[ \-]\d{2,4}|\d{4}-\d{2}-\d{2}"
_LINE = re.compile(rf"^\s*({_DATE})\s+(.+?)\s*$")
_AMOUNT = re.compile(r"^[\d,]+\.\d{2}(?:[A-Za-z]{2})?$")
_OPENING = re.compile(r"opening\s+balance\D{0,25}([\d,]+\.\d{2})", re.I)
_JUNK = re.compile(r"total|opening balance|closing balance|statement|page \d|generated|summary", re.I)
_CREDIT_WORDS = re.compile(
    r"(?<![A-Z0-9])(CR|CREDIT|DEPOSIT|SALARY|STIPEND|REFUND|CASHBACK|INTEREST)(?![A-Z0-9])"
)


def _guess_direction(description):
    return "credit" if _CREDIT_WORDS.search(description.upper()) else "debit"


def rows_from_text(lines):
    opening = None
    for line in lines:
        m = _OPENING.search(line)
        if m:
            opening, _ = parse_amount(m.group(1))
            break

    out, prev_balance = [], opening
    for line in lines:
        m = _LINE.match(line)
        if not m:
            text = line.strip()
            if out and text and not _JUNK.search(text) and not any(_AMOUNT.match(t) for t in text.split()):
                out[-1].description = f"{out[-1].description} {text}".strip()
            continue

        d = parse_date(m.group(1))
        if d is None:
            continue
        tokens = m.group(2).split()
        amounts, flags = [], []
        while tokens and len(amounts) < 3:
            t = tokens[-1]
            if t.upper() in ("DR", "CR"):
                flags.append(t.lower())
                tokens.pop()
            elif _AMOUNT.match(t):
                amounts.append(tokens.pop())
            else:
                break
        amounts.reverse()
        flags.reverse()
        if not amounts:
            continue
        if tokens and parse_date(tokens[-1]):  # trailing "value date" column
            tokens.pop()
        description = " ".join(tokens)

        parsed = [parse_amount(a) for a in amounts]
        first_flag = parsed[0][1] or (flags[0] if len(flags) == len(amounts) else None)
        balance = None
        if len(parsed) == 1:
            amount = parsed[0][0]
        elif len(parsed) == 2:
            amount, balance = parsed[0][0], parsed[1][0]
        else:  # debit, credit, balance
            debit, credit, balance = parsed[0][0], parsed[1][0], parsed[2][0]
            amount = debit if debit and debit > 0 else credit
            first_flag = "dr" if debit and debit > 0 else "cr"
        if not amount or amount <= 0:
            continue

        direction = None
        if balance is not None and prev_balance is not None:
            change = balance - prev_balance
            if abs(abs(change) - amount) < Decimal("0.01"):
                direction = "debit" if change < 0 else "credit"
        if direction is None:
            direction = {"dr": "debit", "cr": "credit", "neg": "debit"}.get(first_flag) or _guess_direction(description)
        if balance is not None:
            prev_balance = balance
        out.append(ParsedRow(d, description, amount, direction, balance, ""))
    return out
