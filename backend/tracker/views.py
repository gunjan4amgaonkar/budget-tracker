from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .categorizer import categorize, merchant_key
from .defaults import setup_new_user
from .models import Account, Budget, Category, CategoryRule, Transaction
from .parsing import ParsedRow, StatementError, parse_amount, parse_date, parse_statement
from .serializers import (
    AccountSerializer, BudgetSerializer, CategorySerializer, RegisterSerializer, TransactionSerializer,
)
from .services import import_rows

User = get_user_model()


# ---------- helpers ----------

def to_int(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def parse_month(value):
    """'2026-12' -> (2026, 12); anything invalid -> the current month."""
    try:
        year, month = (int(p) for p in str(value).split("-"))
        if 1 <= month <= 12 and 2000 <= year <= 2100:
            return year, month
    except ValueError:
        pass
    today = timezone.localdate()
    return today.year, today.month


def user_rules(user):
    return [(r.keyword, r.category.name) for r in CategoryRule.objects.filter(user=user).select_related("category")]


# ---------- auth ----------

class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        user = User.objects.create_user(username=d["username"], email=d.get("email", ""), password=d["password"])
        setup_new_user(user)
        refresh = RefreshToken.for_user(user)
        return Response(
            {"access": str(refresh.access_token), "refresh": str(refresh), "user": {"username": user.username}},
            status=status.HTTP_201_CREATED,
        )


class MeView(APIView):
    def get(self, request):
        return Response({"username": request.user.username, "email": request.user.email})


# ---------- accounts, categories ----------

class AccountViewSet(viewsets.ModelViewSet):
    serializer_class = AccountSerializer
    pagination_class = None

    def get_queryset(self):
        return Account.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return Category.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


# ---------- transactions ----------

class TransactionViewSet(viewsets.ModelViewSet):
    serializer_class = TransactionSerializer

    def get_queryset(self):
        qs = Transaction.objects.filter(user=self.request.user).select_related("account", "category")
        p = self.request.query_params
        if to_int(p.get("account")):
            qs = qs.filter(account_id=to_int(p["account"]))
        if p.get("category") == "none":
            qs = qs.filter(category__isnull=True)
        elif to_int(p.get("category")):
            qs = qs.filter(category_id=to_int(p["category"]))
        if p.get("type") in ("expense", "income", "transfer"):
            qs = qs.filter(type=p["type"])
        if p.get("month"):
            year, month = parse_month(p["month"])
            qs = qs.filter(date__year=year, date__month=month)
        if p.get("search"):
            qs = qs.filter(description__icontains=p["search"].strip())
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        data = serializer.validated_data
        category = data.get("category")
        direction = data.get("direction") or ("credit" if data.get("type") == "income" else "debit")
        if category is None:
            name = categorize(data.get("description", ""), direction, user_rules(user))
            category = Category.objects.filter(user=user, name=name).first()
        serializer.save(user=user, source="manual", category=category, direction=direction)

    def partial_update(self, request, *args, **kwargs):
        """PATCH. Send {"category": id, "apply_to_similar": true} to also teach the app this merchant."""
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()

        applied = 0
        wants_similar = str(request.data.get("apply_to_similar", "")).lower() in ("1", "true", "yes")
        if wants_similar and "category" in request.data and instance.category_id:
            key = merchant_key(instance.description)
            if key:
                CategoryRule.objects.update_or_create(
                    user=request.user, keyword=key, defaults={"category": instance.category}
                )
                applied = (
                    Transaction.objects.filter(user=request.user, description__icontains=key)
                    .exclude(pk=instance.pk).exclude(type="transfer")
                    .update(category=instance.category)
                )
        data = dict(serializer.data)
        data["applied_count"] = applied
        return Response(data)


class BulkTransactionsView(APIView):
    """For clients that read transactions themselves (e.g. the Android SMS reader in Phase 2).

    POST {"account": 1, "transactions": [{"date": "2026-12-01", "description": "...",
          "amount": 349.0, "direction": "debit", "reference": "optional"}]}
    """

    def post(self, request):
        account = Account.objects.filter(user=request.user, pk=to_int(request.data.get("account"))).first()
        if not account:
            return Response({"detail": "Choose an account."}, status=400)
        items = request.data.get("transactions")
        if not isinstance(items, list) or not items:
            return Response({"detail": "Send a non-empty 'transactions' list."}, status=400)
        if len(items) > 2000:
            return Response({"detail": "Send at most 2000 transactions at a time."}, status=400)

        rows = []
        for n, item in enumerate(items, start=1):
            d = parse_date(item.get("date"))
            amount, flag = parse_amount(item.get("amount"))
            direction = item.get("direction")
            if direction not in ("debit", "credit"):
                direction = {"dr": "debit", "neg": "debit", "cr": "credit"}.get(flag)
            if d is None or not amount or amount <= 0 or direction is None:
                return Response({"detail": f"Transaction #{n} needs a date, an amount and a direction."}, status=400)
            rows.append(ParsedRow(d, str(item.get("description", ""))[:500], amount, direction, None,
                                  str(item.get("reference", ""))[:100]))
        return Response(import_rows(request.user, account, rows, source="sms"), status=201)


class ImportView(APIView):
    """Upload a bank statement (CSV, Excel or PDF) into one of the user's accounts."""

    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        upload = request.FILES.get("file")
        if not upload:
            return Response({"detail": "Choose a statement file."}, status=400)
        if upload.size > settings.MAX_STATEMENT_UPLOAD_MB * 1024 * 1024:
            return Response({"detail": f"File is too large (max {settings.MAX_STATEMENT_UPLOAD_MB} MB)."}, status=400)
        account = Account.objects.filter(user=request.user, pk=to_int(request.data.get("account"))).first()
        if not account:
            return Response({"detail": "Choose which account this statement belongs to."}, status=400)

        try:
            result = parse_statement(upload.read(), upload.name, request.data.get("password") or None)
        except StatementError as e:
            return Response({"detail": e.message, "code": e.code}, status=400)

        summary = import_rows(request.user, account, result.rows, source="upload")
        summary["warnings"] = result.warnings
        return Response(summary, status=201)


# ---------- dashboard ----------

class SummaryView(APIView):
    """Totals for one month, optionally for a single account. Transfers are never counted."""

    def get(self, request):
        user = request.user
        year, month = parse_month(request.query_params.get("month"))
        account_id = to_int(request.query_params.get("account"))

        month_qs = Transaction.objects.filter(user=user, date__year=year, date__month=month)
        qs = month_qs.filter(account_id=account_id) if account_id else month_qs
        expenses = qs.filter(type="expense")

        totals = {r["type"]: r["total"] for r in qs.values("type").order_by().annotate(total=Sum("amount"))}
        legs = {
            r["direction"]: r["total"]
            for r in qs.filter(type="transfer").values("direction").order_by().annotate(total=Sum("amount"))
        }

        by_category = [
            {"name": r["category__name"] or "Uncategorized", "color": r["category__color"] or "#94a3b8",
             "total": float(r["total"])}
            for r in expenses.values("category__name", "category__color").order_by().annotate(total=Sum("amount"))
            .order_by("-total")
        ]
        daily = [
            {"date": r["date"].isoformat(), "total": float(r["total"])}
            for r in expenses.values("date").order_by().annotate(total=Sum("amount")).order_by("date")
        ]

        per_account = {a.id: {"id": a.id, "name": a.name, "spent": 0.0, "income": 0.0}
                       for a in Account.objects.filter(user=user)}
        for r in month_qs.values("account_id", "type").order_by().annotate(total=Sum("amount")):
            row = per_account.get(r["account_id"])
            if row and r["type"] == "expense":
                row["spent"] = float(r["total"])
            elif row and r["type"] == "income":
                row["income"] = float(r["total"])

        top = expenses.select_related("account", "category").order_by("-amount")[:5]
        months = [d.strftime("%Y-%m") for d in Transaction.objects.filter(user=user).dates("date", "month", order="DESC")]

        return Response({
            "month": f"{year}-{month:02d}",
            "expense": float(totals.get("expense") or 0),
            "income": float(totals.get("income") or 0),
            "transfers_out": float(legs.get("debit") or 0),
            "transfers_in": float(legs.get("credit") or 0),
            "by_category": by_category,
            "daily": daily,
            "by_account": list(per_account.values()),
            "top_expenses": [
                {"id": t.id, "date": t.date.isoformat(), "description": t.description, "amount": float(t.amount),
                 "account": t.account.name, "category": t.category.name if t.category else None}
                for t in top
            ],
            "months": months,
        })


class BudgetViewSet(viewsets.ModelViewSet):
    serializer_class = BudgetSerializer
    pagination_class = None

    def get_queryset(self):
        return Budget.objects.filter(user=self.request.user).select_related("category")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class BudgetStatusView(APIView):
    """Each budget with how much has been spent in the month so far."""

    def get(self, request):
        year, month = parse_month(request.query_params.get("month"))
        spent = {
            r["category_id"]: r["total"]
            for r in Transaction.objects.filter(user=request.user, type="expense", date__year=year, date__month=month)
            .values("category_id").order_by().annotate(total=Sum("amount"))
        }
        out = []
        for b in Budget.objects.filter(user=request.user).select_related("category"):
            used = float(spent.get(b.category_id) or 0)
            limit = float(b.monthly_limit)
            out.append({
                "id": b.id, "category": b.category_id, "category_name": b.category.name,
                "color": b.category.color, "limit": limit, "spent": used,
                "percent": round(used / limit * 100, 1) if limit else 0,
            })
        return Response({"month": f"{year}-{month:02d}", "budgets": out})
