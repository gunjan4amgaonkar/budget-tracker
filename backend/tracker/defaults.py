from .models import Account, Category

DEFAULT_CATEGORIES = [
    ("Food & Dining", "#f97316"),
    ("Groceries", "#84cc16"),
    ("Transport", "#0ea5e9"),
    ("Shopping", "#ec4899"),
    ("Bills & Recharge", "#8b5cf6"),
    ("Entertainment", "#f43f5e"),
    ("Health", "#14b8a6"),
    ("Education", "#6366f1"),
    ("Rent & Housing", "#a16207"),
    ("Cash Withdrawal", "#64748b"),
    ("Investments", "#16a34a"),
    ("Salary & Income", "#22c55e"),
    ("Transfer", "#94a3b8"),
    ("Other", "#78716c"),
]


def setup_new_user(user):
    """Give a new user the default categories and a Cash account."""
    Category.objects.bulk_create([Category(user=user, name=n, color=c) for n, c in DEFAULT_CATEGORIES])
    Account.objects.get_or_create(user=user, name="Cash", defaults={"kind": "cash"})
