from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal


class StatementError(Exception):
    """Raised when a statement file cannot be read. `code` lets the UI react (e.g. ask for a password)."""

    def __init__(self, message, code="invalid"):
        super().__init__(message)
        self.message = message
        self.code = code


@dataclass
class ParsedRow:
    date: date
    description: str
    amount: Decimal  # always positive
    direction: str  # "debit" (money out) or "credit" (money in)
    balance: Decimal | None = None
    reference: str = ""


@dataclass
class ParseResult:
    rows: list = field(default_factory=list)
    warnings: list = field(default_factory=list)
