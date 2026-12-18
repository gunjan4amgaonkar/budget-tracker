"""Smart features that read the user's transactions: recurring bills, budget alerts and goal progress.

No Django in here, so every rule can be tested with plain lists and dates.
"""
import calendar
import math
import re
from collections import Counter, defaultdict
from datetime import date, timedelta
from statistics import median

from .categorizer import merchant_key

MONTHLY_MIN_DAYS = 24      # two payments of the same bill are 24 to 38 days apart
MONTHLY_MAX_DAYS = 38
MAX_DAY_DRIFT = 6          # and fall on roughly the same day of the month
STILL_ACTIVE_DAYS = 70     # a bill whose last payment is older than this has probably been cancelled
OVERDUE_AFTER_DAYS = 5     # grace days before a missing payment is called overdue
DUE_SOON_DAYS = 7
HABIT_RATIO = 1.6          # a merchant paid this many times per month on average is a habit (food, rides), not a bill
LIKELY_MAX_SPREAD = 0.05   # with only two payments, demand almost the same amount...
LIKELY_MAX_DRIFT = 3       # ...on almost the same day of the month
DESCRIPTORS = {"RENT", "SIP", "RECHARGE", "PREPAID", "POSTPAID", "BROADBAND", "FEES", "INSURANCE", "SUBSCRIPTION",
               "EMI", "LOAN", "PREMIUM", "MEMBERSHIP"}


def inr(value):
    """12345678 -> '₹1,23,45,678' (Indian digit grouping)."""
    n = int(round(float(value)))
    sign = "-" if n < 0 else ""
    digits = str(abs(n))
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        digits = ",".join(parts + [tail])
    return f"{sign}₹{digits}"


def add_months(d, months):
    """Same day in another month (a 31st becomes the month's last day when needed)."""
    index = d.year * 12 + (d.month - 1) + months
    year, month = divmod(index, 12)
    month += 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1]))


# ---------- recurring bills ----------

def _amount_clusters(items):
    """Group payments of about the same amount (within 15% or ₹30), so a ₹199 plan and a ₹499 plan stay apart."""
    clusters = []
    for item in sorted(items, key=lambda r: r["amount"]):
        for cluster in clusters:
            ref = cluster[0]["amount"]
            if abs(item["amount"] - ref) <= max(ref * 0.15, 30):
                cluster.append(item)
                break
        else:
            clusters.append([item])
    return clusters


def _monthly_pattern(cluster, today):
    if len(cluster) < 2:
        return None
    cluster = sorted(cluster, key=lambda r: r["date"])
    months = {(r["date"].year, r["date"].month) for r in cluster}
    if len(months) != len(cluster):  # two payments in one month: shopping habit, not a bill
        return None
    gaps = [(b["date"] - a["date"]).days for a, b in zip(cluster, cluster[1:])]
    if any(g < MONTHLY_MIN_DAYS or g > MONTHLY_MAX_DAYS for g in gaps):
        return None
    days = [r["date"].day for r in cluster]
    if max(days) - min(days) > MAX_DAY_DRIFT:
        return None
    if len(cluster) == 2:
        amounts = [r["amount"] for r in cluster]
        if max(amounts) - min(amounts) > max(min(amounts) * LIKELY_MAX_SPREAD, 10) or max(days) - min(days) > LIKELY_MAX_DRIFT:
            return None
    last = cluster[-1]
    if (today - last["date"]).days > STILL_ACTIVE_DAYS:
        return None

    next_due = add_months(last["date"], 1)
    days_until = (next_due - today).days
    if days_until < -OVERDUE_AFTER_DAYS:
        status = "overdue"
    elif days_until <= DUE_SOON_DAYS:
        status = "due_soon"
    else:
        status = "upcoming"
    amount = float(median(r["amount"] for r in cluster))
    category = Counter(r.get("category") for r in cluster if r.get("category")).most_common(1)
    return {
        "amount": round(amount, 2),
        "count": len(cluster),
        "confidence": "confirmed" if len(cluster) >= 3 else "likely",
        "last_date": last["date"].isoformat(),
        "next_due": next_due.isoformat(),
        "days_until": days_until,
        "status": status,
        "category": category[0][0] if category else None,
        "account": last.get("account"),
    }


def display_name(description, key):
    """'UPI-HOSTEL RENT-landlord@sbi-12' -> 'Hostel Rent'; 'NETFLIX.COM-9' -> 'Netflix'."""
    tokens = [t for t in re.split(r"[\s\-/@:_.,*()]+", (description or "").upper()) if t]
    if key in tokens:
        i = tokens.index(key)
        if i + 1 < len(tokens) and tokens[i + 1] in DESCRIPTORS:
            return f"{key} {tokens[i + 1]}".title()
    return key.title()


def detect_recurring(rows, today):
    """rows: dicts with date, amount, description (and optionally account, category) of EXPENSES.
    Returns the monthly bills and subscriptions found, soonest due first."""
    groups = defaultdict(list)
    for row in rows:
        key = merchant_key(row.get("description") or "")
        if key:
            groups[key].append(row)

    found = []
    for key, items in groups.items():
        months = {(r["date"].year, r["date"].month) for r in items}
        if len(items) > HABIT_RATIO * len(months):
            continue
        for cluster in _amount_clusters(items):
            hit = _monthly_pattern(cluster, today)
            if hit:
                hit["name"] = display_name(max(cluster, key=lambda r: r["date"]).get("description"), key)
                found.append(hit)
    found.sort(key=lambda h: (h["days_until"], h["name"]))
    return found


# ---------- alerts ----------

def budget_alerts(budgets, today):
    """budgets: dicts with category (name), limit and spent for the current month."""
    days_in_month = calendar.monthrange(today.year, today.month)[1]
    alerts = []
    for b in budgets:
        limit, spent = float(b["limit"]), float(b["spent"])
        if limit <= 0:
            continue
        percent = round(spent / limit * 100)
        name = b["category"]
        if percent >= 100:
            alerts.append({
                "kind": "budget", "level": "over", "severity": "danger", "percent": percent, "category": name,
                "title": f"{name} is over budget",
                "detail": f"You have spent {inr(spent)} of {inr(limit)} ({percent}%).",
            })
        elif percent >= 80:
            alerts.append({
                "kind": "budget", "level": "warn", "severity": "warning", "percent": percent, "category": name,
                "title": f"{name} is at {percent}% of its budget",
                "detail": f"Only {inr(limit - spent)} left of {inr(limit)} for the rest of the month.",
            })
        elif today.day >= 7 and spent > 0:
            projected = spent / today.day * days_in_month
            if projected > limit * 1.05:
                alerts.append({
                    "kind": "budget", "level": "pace", "severity": "info", "percent": percent, "category": name,
                    "title": f"{name} is on track to go over",
                    "detail": f"At this pace you will spend about {inr(projected)} against a {inr(limit)} budget.",
                })
    return alerts


def bill_alerts(recurring):
    alerts = []
    for r in recurring:
        if r["status"] == "overdue":
            alerts.append({
                "kind": "bill", "level": "overdue", "severity": "warning", "name": r["name"],
                "title": f"{r['name']} payment looks missed",
                "detail": f"It usually leaves your account around day {int(r['next_due'][8:10])} of the month. Last paid {r['last_date']}.",
            })
        elif r["status"] == "due_soon" and r["days_until"] <= 3:
            when = "today" if r["days_until"] <= 0 else ("tomorrow" if r["days_until"] == 1 else f"in {r['days_until']} days")
            alerts.append({
                "kind": "bill", "level": "due", "severity": "info", "name": r["name"],
                "title": f"{r['name']} is due {when}",
                "detail": f"About {inr(r['amount'])} is expected.",
            })
    return alerts


_ORDER = {"over": 0, "overdue": 1, "due": 2, "warn": 3, "pace": 4}


def build_alerts(budgets, recurring, today):
    alerts = budget_alerts(budgets, today) + bill_alerts(recurring)
    alerts.sort(key=lambda a: (_ORDER[a["level"]], -a.get("percent", 0)))
    return alerts


# ---------- goals ----------

def goal_progress(target, saved, deadline, today):
    """Numbers for a savings goal card."""
    target, saved = float(target), float(saved)
    remaining = max(target - saved, 0.0)
    percent = min(100, round(saved / target * 100)) if target > 0 else 0
    days_left = (deadline - today).days if deadline else None
    monthly_needed = None
    if deadline and remaining > 0 and days_left is not None and days_left > 0:
        monthly_needed = math.ceil(remaining / max(1, math.ceil(days_left / 30.44)))
    return {
        "percent": percent,
        "remaining": round(remaining, 2),
        "done": remaining == 0 and target > 0,
        "days_left": days_left,
        "monthly_needed": monthly_needed,
        "overdue": bool(deadline and days_left is not None and days_left < 0 and remaining > 0),
    }


def goal_deadline_from_today(today, months):
    return today + timedelta(days=30 * months)
