from django.conf import settings
from django.db import models


class Account(models.Model):
    """A place money lives: a bank account, cash, a wallet or a card."""

    KINDS = [("bank", "Bank account"), ("cash", "Cash"), ("wallet", "Wallet / UPI app"), ("card", "Credit card")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="accounts")
    name = models.CharField(max_length=80)
    bank = models.CharField(max_length=80, blank=True)
    kind = models.CharField(max_length=10, choices=KINDS, default="bank")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint(fields=["user", "name"], name="uniq_account_name_per_user")]

    def __str__(self):
        return self.name


class Category(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=60)
    color = models.CharField(max_length=9, default="#64748b")

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"
        constraints = [models.UniqueConstraint(fields=["user", "name"], name="uniq_category_name_per_user")]

    def __str__(self):
        return self.name


class Transaction(models.Model):
    TYPES = [("expense", "Expense"), ("income", "Income"), ("transfer", "Transfer between own accounts")]
    SOURCES = [("upload", "Statement upload"), ("manual", "Added manually"), ("sms", "SMS")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="transactions")
    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="transactions")
    date = models.DateField(db_index=True)
    description = models.CharField(max_length=500, blank=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)  # always positive; `type` says which way
    type = models.CharField(max_length=10, choices=TYPES, default="expense")
    # Which way the money moved. Never changes, so a transfer can always be turned back into expense/income.
    direction = models.CharField(max_length=6, choices=[("debit", "Money out"), ("credit", "Money in")], default="debit")
    category =models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="transactions")
    balance = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    reference = models.CharField(max_length=100, blank=True)
    fingerprint = models.CharField(max_length=40, null=True, blank=True)  # detects re-uploaded statements
    source = models.CharField(max_length=10, choices=SOURCES, default="manual")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        constraints = [models.UniqueConstraint(fields=["user", "fingerprint"], name="uniq_fingerprint_per_user")]
        indexes = [models.Index(fields=["user", "date"])]

    def __str__(self):
        return f"{self.date} {self.description[:30]} {self.amount}"


class Budget(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="budgets")
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="budgets")
    monthly_limit = models.DecimalField(max_digits=14, decimal_places=2)
    is_demo = models.BooleanField(default=False)  # created by the "sample data" button, removed with it

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "category"], name="uniq_budget_per_category")]


class Goal(models.Model):
    """Something the user is saving up for, e.g. a laptop."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals")
    name = models.CharField(max_length=80)
    emoji = models.CharField(max_length=8, default="🎯", blank=True)
    target_amount = models.DecimalField(max_digits=14, decimal_places=2)
    saved_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    deadline = models.DateField(null=True, blank=True)
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return self.name


class CategoryRule(models.Model):
    """Learned from the user's corrections: 'SWIGGY' -> Food & Dining."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="category_rules")
    keyword = models.CharField(max_length=100)  # stored upper-case
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="rules")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "keyword"], name="uniq_rule_keyword_per_user")]
