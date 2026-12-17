"""Spot money moved between the user's own accounts so it isn't counted as spending or income."""
from collections import defaultdict


def match_transfers(items, max_gap_days=1):
    """items: dicts with id, account_id, date, amount (Decimal) and type ('expense' | 'income').

    Returns [(expense_id, income_id), ...]: same amount, different accounts, dates at most
    `max_gap_days` apart, each transaction used once.
    """
    expenses, incomes = defaultdict(list), defaultdict(list)
    for item in items:
        if item["type"] == "expense":
            expenses[item["amount"]].append(item)
        elif item["type"] == "income":
            incomes[item["amount"]].append(item)

    pairs = []
    for amount, outgoing in expenses.items():
        candidates = list(incomes.get(amount, []))
        for out in sorted(outgoing, key=lambda x: x["date"]):
            best = None
            for inc in candidates:
                if inc["account_id"] == out["account_id"]:
                    continue
                gap = abs((inc["date"] - out["date"]).days)
                if gap <= max_gap_days and (best is None or gap < best[0]):
                    best = (gap, inc)
            if best:
                candidates.remove(best[1])
                pairs.append((out["id"], best[1]["id"]))
    return pairs
