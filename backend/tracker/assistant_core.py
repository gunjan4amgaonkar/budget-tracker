"""The maths behind the chat assistant. No Django and no network here, so every rule can be tested with plain numbers.

The assistant never does arithmetic itself: it asks for these functions and then puts their results into words.
"""
import calendar
import math
from datetime import date

from .insights import add_months, inr


def month_changes(now, before, top=3):
    """now / before: {category: spent}. Biggest increases and decreases, as [(category, change)]."""
    names = set(now) | set(before)
    deltas = [(n, round(now.get(n, 0.0) - before.get(n, 0.0), 2)) for n in names]
    up = sorted([d for d in deltas if d[1] > 0], key=lambda d: -d[1])[:top]
    down = sorted([d for d in deltas if d[1] < 0], key=lambda d: d[1])[:top]
    return {"up": up, "down": down}


def days_left_in_month(today):
    """Days still to go this month, counting today (never less than 1)."""
    return max(1, calendar.monthrange(today.year, today.month)[1] - today.day + 1)


def afford(amount, income_expected, spent_so_far, bills_still_due, today, comfort=0.2):
    """Can the user spend `amount` more this month?

    Money left = expected income - what is already spent - bills that are still to come this month.
    'comfortable' keeps at least `comfort` (20%) of income free afterwards, 'tight' stays above zero.
    """
    amount = float(amount)
    days = days_left_in_month(today)
    left = income_expected - spent_so_far - bills_still_due
    after = left - amount
    result = {
        "amount": round(amount, 2),
        "income_expected": round(income_expected, 2),
        "spent_so_far": round(spent_so_far, 2),
        "bills_still_due": round(bills_still_due, 2),
        "money_left_before": round(left, 2),
        "money_left_after": round(after, 2),
        "days_left": days,
        "per_day_after": round(max(after, 0) / days, 2),
    }
    if income_expected <= 0:
        result["verdict"] = "unknown"
        result["note"] = "No income found in the uploaded statements, so affordability cannot be judged."
    elif after < 0:
        result["verdict"] = "not_affordable"
        result["shortfall"] = round(-after, 2)
    elif after < income_expected * comfort:
        result["verdict"] = "tight"
    else:
        result["verdict"] = "comfortable"
    return result


def goal_eta(target, saved, monthly, today):
    """When will a goal be reached if `monthly` rupees go into it every month?"""
    target, saved, monthly = float(target), float(saved), float(monthly)
    remaining = max(target - saved, 0.0)
    if remaining == 0:
        return {"remaining": 0.0, "done": True}
    if monthly <= 0:
        return {"remaining": round(remaining, 2), "done": False, "months": None}
    months = math.ceil(remaining / monthly)
    return {
        "remaining": round(remaining, 2), "done": False, "monthly": round(monthly, 2),
        "months": months, "finish_month": add_months(today, months).strftime("%B %Y"),
    }


def bills_due_within(recurring, today, days=7):
    """Bills whose next payment is due in the next `days` days, or that look overdue."""
    soon = [b for b in recurring if b["status"] != "overdue" and 0 <= b["days_until"] <= days]
    overdue = [b for b in recurring if b["status"] == "overdue"]
    return soon, overdue


def bills_left_this_month(recurring, today):
    """Total of bills that fall due from today to the end of this month (overdue ones are probably cancelled)."""
    month_end = date(today.year, today.month, calendar.monthrange(today.year, today.month)[1]).isoformat()
    return round(sum(b["amount"] for b in recurring if b["status"] != "overdue" and today.isoformat() <= b["next_due"] <= month_end), 2)


def pick_goal(goals, name):
    """Find the goal the user meant: exact name first, then 'contains' either way. None when unclear."""
    wanted = (name or "").strip().lower()
    if not wanted:
        return goals[0] if len(goals) == 1 else None
    for g in goals:
        if g["name"].lower() == wanted:
            return g
    hits = [g for g in goals if wanted in g["name"].lower() or g["name"].lower() in wanted]
    return hits[0] if len(hits) == 1 else None


def rupees(value):
    return inr(value)
