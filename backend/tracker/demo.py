"""Sample data so a new user can see the app working before uploading a real statement.

Everything created here lives in accounts whose name ends with " (Demo)", so it can be removed again in one go
without ever touching the user's own accounts.
"""
import math
import random
from datetime import date
from decimal import Decimal

from django.db import transaction as db_transaction

from .insights import add_months
from .models import Account, Budget, Category, Goal, Transaction

DEMO_SUFFIX = " (Demo)"
MONTHS_BACK = 3  # this month and the two before it

SALARY_ACCOUNT = "SBI Salary" + DEMO_SUFFIX
MAIN_ACCOUNT = "HDFC Savings" + DEMO_SUFFIX
WALLET_ACCOUNT = "Paytm Wallet" + DEMO_SUFFIX

# (description, category, low, high, how many times per month, account)
SPENDING = [
    ("UPI-SWIGGY-swiggy@icici-{n}", "Food & Dining", 120, 520, 7, MAIN_ACCOUNT),
    ("UPI-ZOMATO-zomato@hdfcbank-{n}", "Food & Dining", 150, 480, 3, MAIN_ACCOUNT),
    ("UPI-CHAI POINT-chaipoint@ybl-{n}", "Food & Dining", 30, 90, 6, WALLET_ACCOUNT),
    ("UPI-BIGBASKET-bigbasket@icici-{n}", "Groceries", 450, 1600, 3, MAIN_ACCOUNT),
    ("UPI-DMART-dmart@okaxis-{n}", "Groceries", 300, 1200, 2, MAIN_ACCOUNT),
    ("UPI-UBER INDIA-uber@axisbank-{n}", "Transport", 90, 340, 4, WALLET_ACCOUNT),
    ("UPI-RAPIDO-rapido@ybl-{n}", "Transport", 40, 160, 4, WALLET_ACCOUNT),
    ("UPI-MSRTC-msrtc@sbi-{n}", "Transport", 80, 260, 2, WALLET_ACCOUNT),
    ("UPI-AMAZON PAY-amazon@apl-{n}", "Shopping", 399, 2400, 2, MAIN_ACCOUNT),
    ("UPI-MYNTRA-myntra@icici-{n}", "Shopping", 699, 2200, 1, MAIN_ACCOUNT),
    ("UPI-BOOKMYSHOW-bms@ybl-{n}", "Entertainment", 200, 650, 1, MAIN_ACCOUNT),
    ("UPI-APOLLO PHARMACY-apollo@okicici-{n}", "Health", 120, 780, 1, MAIN_ACCOUNT),
    ("UPI-UNSTOP-unstop@hdfcbank-{n}", "Education", 99, 499, 1, MAIN_ACCOUNT),
    ("ATM WDL-SBI ATM AMRAVATI-{n}", "Cash Withdrawal", 500, 2000, 1, SALARY_ACCOUNT),
]
# (description, category, amount, day of month, account)
FIXED = [
    ("UPI-HOSTEL RENT-landlord@sbi-{n}", "Rent & Housing", 6500, 5, SALARY_ACCOUNT),
    ("NETFLIX.COM-{n}", "Entertainment", 199, 9, MAIN_ACCOUNT),
    ("UPI-JIO PREPAID RECHARGE-jio@icici-{n}", "Bills & Recharge", 299, 12, MAIN_ACCOUNT),
    ("UPI-GROWW SIP-groww@hdfcbank-{n}", "Investments", 1000, 7, SALARY_ACCOUNT),
]
INCOME = [
    ("NEFT-STIPEND-ACME LABS-{n}", "Salary & Income", 18000, 1, SALARY_ACCOUNT),
    ("UPI-FREELANCE PAYMENT-client@okhdfc-{n}", "Salary & Income", 4500, 18, MAIN_ACCOUNT),
]
TRANSFER_AMOUNT = 5000
TRANSFER_DAY = 3

# Sample budgets are sized from this month's sample spending, so the alerts have something to say:
# (category, spent as a share of the limit): over, nearly over, comfortable.
DEMO_BUDGETS = [("Food & Dining", 1.15), ("Shopping", 0.85), ("Transport", 0.5), ("Groceries", 0.6)]
# (name, emoji, target, saved, months until the deadline)
DEMO_GOALS = [
    ("New laptop", "💻", 60000, 18500, 8),
    ("Goa trip with friends", "🏖️", 15000, 9000, 3),
    ("Emergency fund", "🛟", 50000, 7000, 0),  # 0 = no deadline
]


def _months(today):
    out = []
    for back in range(MONTHS_BACK - 1, -1, -1):
        index = today.year * 12 + today.month - 1 - back
        out.append((index // 12, index % 12 + 1))
    return out


def is_loaded(user):
    return Account.objects.filter(user=user, name__endswith=DEMO_SUFFIX).exists()


def load_demo(user, today=None):
    """Create the sample accounts and about three months of transactions. Returns how many were added (0 = already there)."""
    if is_loaded(user):
        return 0
    today = today or date.today()
    rng = random.Random(2026)  # same numbers every time, so screenshots and tests are stable
    categories = {c.name: c for c in Category.objects.filter(user=user)}

    with db_transaction.atomic():
        accounts = {
            SALARY_ACCOUNT: Account.objects.create(user=user, name=SALARY_ACCOUNT, bank="State Bank of India", kind="bank"),
            MAIN_ACCOUNT: Account.objects.create(user=user, name=MAIN_ACCOUNT, bank="HDFC Bank", kind="bank"),
            WALLET_ACCOUNT: Account.objects.create(user=user, name=WALLET_ACCOUNT, bank="Paytm", kind="wallet"),
        }
        rows = []
        counter = 1000

        def add(account_name, day, description, category, amount, type_, direction):
            nonlocal counter
            counter += 1
            rows.append(Transaction(
                user=user,
                account=accounts[account_name],
                date=day,
                description=description.format(n=counter),
                amount=Decimal(str(amount)).quantize(Decimal("0.01")),
                type=type_,
                direction=direction,
                category=categories.get(category) or categories.get("Other"),
                source="manual",
            ))

        for year, month in _months(today):
            last_day = 28  # safe for every month
            is_current = (year, month) == (today.year, today.month)
            limit = today.day if is_current else last_day

            def when(day):
                return date(year, month, min(day, last_day))

            for desc, cat, amount, day, acc in INCOME:
                if day <= limit:
                    add(acc, when(day), desc, cat, amount, "income", "credit")
            for desc, cat, amount, day, acc in FIXED:
                if day <= limit:
                    add(acc, when(day), desc, cat, amount, "expense", "debit")
            if TRANSFER_DAY <= limit:
                add(SALARY_ACCOUNT, when(TRANSFER_DAY), "UPI-SELF TRANSFER TO HDFC-{n}", "Transfer", TRANSFER_AMOUNT, "transfer", "debit")
                add(MAIN_ACCOUNT, when(TRANSFER_DAY), "UPI-SELF TRANSFER FROM SBI-{n}", "Transfer", TRANSFER_AMOUNT, "transfer", "credit")
            for desc, cat, low, high, times, acc in SPENDING:
                for _ in range(times):
                    day = rng.randint(1, limit)
                    add(acc, when(day), desc, cat, round(rng.uniform(low, high), 0), "expense", "debit")

        Transaction.objects.bulk_create(rows, batch_size=500)

        # Sample budgets and goals, never touching ones the user already has.
        this_month = {}
        for t in rows:
            if t.type == "expense" and (t.date.year, t.date.month) == (today.year, today.month) and t.category:
                this_month[t.category.name] = this_month.get(t.category.name, 0) + float(t.amount)
        taken = set(Budget.objects.filter(user=user).values_list("category__name", flat=True))
        for name, share in DEMO_BUDGETS:
            if name in taken or name not in categories or not this_month.get(name):
                continue
            limit = max(100, math.ceil(this_month[name] / share / 100) * 100)
            Budget.objects.create(user=user, category=categories[name], monthly_limit=limit, is_demo=True)
        for name, emoji, target, saved, months in DEMO_GOALS:
            Goal.objects.create(
                user=user, name=name, emoji=emoji, target_amount=target, saved_amount=saved,
                deadline=add_months(today, months) if months else None, is_demo=True,
            )
    return len(rows)


def clear_demo(user):
    """Delete the sample accounts (their transactions go with them). Returns how many accounts were removed."""
    accounts = Account.objects.filter(user=user, name__endswith=DEMO_SUFFIX)
    count = accounts.count()
    accounts.delete()
    Budget.objects.filter(user=user, is_demo=True).delete()
    Goal.objects.filter(user=user, is_demo=True).delete()
    return count
