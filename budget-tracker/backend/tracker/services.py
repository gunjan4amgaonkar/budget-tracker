"""Importing transactions: categorize, skip duplicates, and mark transfers between the user's accounts."""
import hashlib
from collections import Counter
from datetime import timedelta
from decimal import Decimal

from django.db import transaction as db_transaction

from .categorizer import categorize
from .models import Category, CategoryRule, Transaction
from .transfers import match_transfers

CENT = Decimal("0.01")


def _chunks(items, size=500):
    items = list(items)
    for i in range(0, len(items), size):
        yield items[i:i + size]


def _normal_description(text):
    return " ".join(text.upper().split())


def make_fingerprint(account_id, row, occurrence):
    """Same account + date + amount + narration + reference (+ nth identical one) => same fingerprint.

    Uploading the same statement twice therefore creates nothing new, while two genuinely identical
    payments on one day (two teas at the same stall) are still both kept.
    """
    raw = "|".join([
        str(account_id), row.date.isoformat(), format(row.amount.quantize(CENT), "f"), row.direction,
        _normal_description(row.description), row.reference.strip(), str(occurrence),
    ])
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


def import_rows(user, account, rows, source="upload"):
    """Save ParsedRow objects. Returns a summary dict for the API."""
    categories = {c.name: c for c in Category.objects.filter(user=user)}
    rules = [(r.keyword, r.category.name) for r in CategoryRule.objects.filter(user=user).select_related("category")]

    seen, prepared = Counter(), []
    for row in rows:
        key = (row.date, row.amount.quantize(CENT), row.direction, _normal_description(row.description), row.reference)
        seen[key] += 1
        prepared.append((make_fingerprint(account.id, row, seen[key]), row))

    existing = set()
    for chunk in _chunks(fp for fp, _ in prepared):
        existing.update(
            Transaction.objects.filter(user=user, fingerprint__in=chunk).values_list("fingerprint", flat=True)
        )

    new_objects, new_fingerprints = [], []
    for fingerprint, row in prepared:
        if fingerprint in existing:
            continue
        category_name = categorize(row.description, row.direction, rules)
        new_objects.append(Transaction(
            user=user,
            account=account,
            date=row.date,
            description=row.description[:500],
            amount=row.amount.quantize(CENT),
            type="expense" if row.direction == "debit" else "income",
            direction=row.direction,
            category=categories.get(category_name) or categories.get("Other"),
            balance=row.balance,
            reference=row.reference[:100],
            fingerprint=fingerprint,
            source=source,
        ))
        new_fingerprints.append(fingerprint)

    transfers = 0
    with db_transaction.atomic():
        Transaction.objects.bulk_create(new_objects, batch_size=500)
        if new_objects:
            transfers = mark_transfers(user, new_fingerprints, categories.get("Transfer"))

    dates = [r.date for r in rows]
    return {
        "found": len(rows),
        "imported": len(new_objects),
        "duplicates": len(rows) - len(new_objects),
        "transfers_marked": transfers,
        "date_from": min(dates).isoformat() if dates else None,
        "date_to": max(dates).isoformat() if dates else None,
    }


def mark_transfers(user, new_fingerprints, transfer_category=None):
    """Look for money moved between the user's own accounts around the newly imported transactions."""
    new_ids = set()
    for chunk in _chunks(new_fingerprints):
        new_ids.update(Transaction.objects.filter(user=user, fingerprint__in=chunk).values_list("id", flat=True))
    new_rows = list(Transaction.objects.filter(id__in=new_ids).values_list("date", flat=True))
    if not new_rows:
        return 0

    window = Transaction.objects.filter(
        user=user,
        type__in=("expense", "income"),
        date__gte=min(new_rows) - timedelta(days=1),
        date__lte=max(new_rows) + timedelta(days=1),
    ).values("id", "account_id", "date", "amount", "type")

    pairs = [p for p in match_transfers(list(window)) if p[0] in new_ids or p[1] in new_ids]
    ids = [i for pair in pairs for i in pair]
    if ids:
        Transaction.objects.filter(id__in=ids).update(type="transfer", category=transfer_category)
    return len(pairs)
