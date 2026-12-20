import csv
import io
import json
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Sum
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from . import ai, assistant_core, assistant_data, recovery
from .categorizer import categorize, merchant_key
from .defaults import setup_new_user
from .demo import clear_demo, is_loaded, load_demo
from .insights import build_alerts, detect_recurring
from .models import Account, Budget, Category, CategoryRule, Goal, Transaction
from .parsing import ParsedRow, StatementError, parse_amount, parse_date, parse_statement
from .serializers import (
    AccountSerializer, BudgetSerializer, CategorySerializer, GoalSerializer, RegisterSerializer, TransactionSerializer,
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
            {
                "access": str(refresh.access_token), "refresh": str(refresh), "user": {"username": user.username},
                "recovery_code": recovery.make_code(settings.SECRET_KEY, user.pk, user.password),
            },
            status=status.HTTP_201_CREATED,
        )


FORGOT_MAX_TRIES = 5
FORGOT_WINDOW_SECONDS = 60 * 60


class ForgotPasswordView(APIView):
    """Reset a password with the recovery code shown at sign-up. Sends back a new code, since the old one is now used."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        username = str(request.data.get("username") or "").strip()
        typed = str(request.data.get("code") or "")
        new_password = str(request.data.get("new_password") or "")
        if not username or not typed or not new_password:
            return Response({"detail": "Fill in your username, recovery code and a new password."}, status=400)

        # Guessing is capped per username (not per IP, which a client could fake behind a proxy).
        key = "forgot:" + username.lower()[:150]
        tries = cache.get(key, 0)
        if tries >= FORGOT_MAX_TRIES:
            return Response({"detail": "Too many wrong tries. Please wait an hour and try again."}, status=429)

        user = User.objects.filter(username__iexact=username, is_active=True).first()
        hash_to_check = user.password if user else "!"
        ok = recovery.matches(settings.SECRET_KEY, user.pk if user else 0, hash_to_check, typed) and user is not None
        if not ok:
            cache.set(key, tries + 1, FORGOT_WINDOW_SECONDS)
            return Response({"detail": "That username and recovery code don't match."}, status=400)

        try:
            validate_password(new_password, user)
        except DjangoValidationError as e:
            return Response({"detail": " ".join(e.messages)}, status=400)

        user.set_password(new_password)
        user.save(update_fields=["password"])
        cache.delete(key)
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token), "refresh": str(refresh), "user": {"username": user.username},
            "recovery_code": recovery.make_code(settings.SECRET_KEY, user.pk, user.password),
        })


class RecoveryCodeView(APIView):
    """The signed-in user's current recovery code (so existing accounts can look it up and save it)."""

    def get(self, request):
        return Response({"code": recovery.make_code(settings.SECRET_KEY, request.user.pk, request.user.password)})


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

def to_decimal(value):
    try:
        return Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        return None


def to_date(value):
    try:
        return date.fromisoformat(str(value).strip())
    except ValueError:
        return None


def filter_transactions(user, p):
    """The filters shared by the transaction list and the export, so a download always matches what is on screen."""
    qs = Transaction.objects.filter(user=user).select_related("account", "category")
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
    if to_date(p.get("date_from")):
        qs = qs.filter(date__gte=to_date(p["date_from"]))
    if to_date(p.get("date_to")):
        qs = qs.filter(date__lte=to_date(p["date_to"]))
    if to_decimal(p.get("min_amount")) is not None:
        qs = qs.filter(amount__gte=to_decimal(p["min_amount"]))
    if to_decimal(p.get("max_amount")) is not None:
        qs = qs.filter(amount__lte=to_decimal(p["max_amount"]))
    if p.get("search"):
        qs = qs.filter(description__icontains=p["search"].strip())
    return qs


class TransactionViewSet(viewsets.ModelViewSet):
    serializer_class = TransactionSerializer

    def get_queryset(self):
        return filter_transactions(self.request.user, self.request.query_params)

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

        # Same totals for the month before, so the dashboard can say "up 12% from last month".
        prev_year, prev_month = (year - 1, 12) if month == 1 else (year, month - 1)
        prev_qs = Transaction.objects.filter(user=user, date__year=prev_year, date__month=prev_month)
        if account_id:
            prev_qs = prev_qs.filter(account_id=account_id)
        prev_totals = {r["type"]: r["total"] for r in prev_qs.values("type").order_by().annotate(total=Sum("amount"))}

        merchants = {}
        for description, amount in expenses.values_list("description", "amount"):
            name = merchant_key(description or "") or "OTHER"
            row = merchants.setdefault(name, {"name": name.title(), "total": 0.0, "count": 0})
            row["total"] += float(amount)
            row["count"] += 1
        top_merchants = sorted(merchants.values(), key=lambda m: -m["total"])[:6]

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
            "previous": {
                "month": f"{prev_year}-{prev_month:02d}",
                "expense": float(prev_totals.get("expense") or 0),
                "income": float(prev_totals.get("income") or 0),
            },
            "top_merchants": top_merchants,
            # Whole-account totals (not just this month): the dashboard uses them to show the getting-started steps.
            "counts": {
                "transactions": Transaction.objects.filter(user=user).count(),
                "budgets": Budget.objects.filter(user=user).count(),
            },
        })


class BudgetViewSet(viewsets.ModelViewSet):
    serializer_class = BudgetSerializer
    pagination_class = None

    def get_queryset(self):
        return Budget.objects.filter(user=self.request.user).select_related("category")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        serializer.save(is_demo=False)  # once the user edits a sample budget it becomes theirs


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


class DemoView(APIView):
    """Sample data for trying the app. GET = is it loaded, POST = load it, DELETE = remove it again."""

    def get(self, request):
        return Response({"loaded": is_loaded(request.user)})

    def post(self, request):
        added = load_demo(request.user)
        return Response({"loaded": True, "added": added}, status=status.HTTP_201_CREATED if added else status.HTTP_200_OK)

    def delete(self, request):
        removed = clear_demo(request.user)
        return Response({"loaded": False, "removed_accounts": removed})


# ---------- goals ----------

class GoalViewSet(viewsets.ModelViewSet):
    serializer_class = GoalSerializer
    pagination_class = None

    def get_queryset(self):
        return Goal.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        serializer.save(is_demo=False)


# ---------- bills, alerts ----------

RECURRING_LOOKBACK_DAYS = 230


def recurring_for(user, today):
    since = today - timedelta(days=RECURRING_LOOKBACK_DAYS)
    rows = [
        {"date": d, "amount": float(a), "description": desc, "account": acc, "category": cat}
        for d, a, desc, acc, cat in Transaction.objects.filter(user=user, type="expense", date__gte=since)
        .values_list("date", "amount", "description", "account__name", "category__name")
    ]
    return detect_recurring(rows, today)


ASSISTANT_MAX_MESSAGE = 500
ASSISTANT_MAX_HISTORY = 6
ASSISTANT_PER_HOUR = 40


class AssistantChatView(APIView):
    """Chat with Noto. Read-only: it answers from the user's own numbers and never changes any data."""

    def post(self, request):
        if not settings.GEMINI_API_KEY:
            return Response({"detail": "The assistant isn't switched on yet. The site owner needs to add a GEMINI_API_KEY."}, status=503)

        message = str(request.data.get("message") or "").strip()
        if not message:
            return Response({"detail": "Type a question first."}, status=400)
        if len(message) > ASSISTANT_MAX_MESSAGE:
            return Response({"detail": f"Please keep the question under {ASSISTANT_MAX_MESSAGE} characters."}, status=400)

        history = []
        raw = request.data.get("history")
        for item in (raw if isinstance(raw, list) else [])[-ASSISTANT_MAX_HISTORY:]:
            if isinstance(item, dict) and item.get("role") in ("user", "assistant") and isinstance(item.get("text"), str) and item["text"].strip():
                history.append({"role": item["role"], "text": item["text"].strip()[:1000]})
        while history and history[0]["role"] != "user":
            history.pop(0)

        key = f"assistant:{request.user.pk}"
        used = cache.get(key, 0)
        if used >= ASSISTANT_PER_HOUR:
            return Response({"detail": "You've asked a lot of questions this hour. Please try again a bit later."}, status=429)
        cache.set(key, used + 1, 60 * 60)

        today = timezone.localdate()
        facts = assistant_data.collect(request.user, today, recurring_for(request.user, today))
        system = assistant_data.SYSTEM_PROMPT + "\nFACTS (JSON):\n" + json.dumps(facts, ensure_ascii=False)
        try:
            reply = ai.ask(
                settings.GEMINI_API_KEY, settings.GEMINI_MODEL, system, history, message,
                assistant_data.TOOL_DECLARATIONS, assistant_data.make_tools(facts, today),
            )
        except ai.AssistantError as e:
            return Response({"detail": e.message}, status=e.status)
        return Response({"reply": reply})


class RecurringView(APIView):
    """Bills and subscriptions found in the user's history (same merchant, same amount, about every month)."""

    def get(self, request):
        items = recurring_for(request.user, timezone.localdate())
        monthly = round(sum(i["amount"] for i in items), 2)
        return Response({"items": items, "monthly_total": monthly, "yearly_total": round(monthly * 12, 2)})


class AlertsView(APIView):
    """Things worth a look right now: budgets close to or over their limit, and bills due or missed."""

    def get(self, request):
        today = timezone.localdate()
        spent = {
            r["category_id"]: r["total"]
            for r in Transaction.objects.filter(user=request.user, type="expense", date__year=today.year, date__month=today.month)
            .values("category_id").order_by().annotate(total=Sum("amount"))
        }
        budgets = [
            {"category": b.category.name, "limit": float(b.monthly_limit), "spent": float(spent.get(b.category_id) or 0)}
            for b in Budget.objects.filter(user=request.user).select_related("category")
        ]
        alerts = build_alerts(budgets, recurring_for(request.user, today), today)
        return Response({"alerts": alerts, "count": len(alerts)})


# ---------- export ----------

EXPORT_LIMIT = 50000
EXPORT_HEADERS = ["Date", "Account", "Description", "Category", "Type", "Money out", "Money in"]


def _safe_cell(text):
    """A spreadsheet runs text that starts with = + - @ as a formula. Prefix those so a bank narration can't."""
    text = text or ""
    return "\'" + text if text[:1] in ("=", "+", "-", "@") else text


def _export_rows(qs):
    for t in qs.order_by("date", "id")[:EXPORT_LIMIT]:
        out = float(t.amount) if t.direction == "debit" else None
        money_in = float(t.amount) if t.direction == "credit" else None
        yield [
            t.date, t.account.name, _safe_cell(t.description),
            t.category.name if t.category else "Uncategorized", t.get_type_display(), out, money_in,
        ]


class ExportView(APIView):
    """Download the transactions that match the same filters as the list, as CSV or Excel."""

    def get(self, request):
        p = request.query_params
        qs = filter_transactions(request.user, p)
        label = p.get("month") or "all"
        if p.get("fmt") == "xlsx":
            return self._xlsx(qs, label)
        return self._csv(qs, label)

    def _csv(self, qs, label):
        buffer = io.StringIO()
        buffer.write("\ufeff")  # lets Excel read the file as UTF-8
        writer = csv.writer(buffer)
        writer.writerow(EXPORT_HEADERS)
        for row in _export_rows(qs):
            writer.writerow([row[0].isoformat()] + row[1:5] + ["" if v is None else f"{v:.2f}" for v in row[5:]])
        response = HttpResponse(buffer.getvalue(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="transactions-{label}.csv"'
        return response

    def _xlsx(self, qs, label):
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill

        wb = Workbook()
        ws = wb.active
        ws.title = "Transactions"
        ws.append(EXPORT_HEADERS)
        for cell in ws[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="047857")
        for row in _export_rows(qs):
            ws.append(row)
        for r in ws.iter_rows(min_row=2, max_col=1):
            r[0].number_format = "DD-MMM-YYYY"
        for r in ws.iter_rows(min_row=2, min_col=6, max_col=7):
            for c in r:
                c.number_format = "#,##0.00"
        for letter, width in zip("ABCDEFG", (13, 22, 52, 20, 18, 14, 14)):
            ws.column_dimensions[letter].width = width
        ws.freeze_panes = "A2"

        summary = wb.create_sheet("Spending by category")
        summary.append(["Category", "Spent"])
        for cell in summary[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="047857")
        totals = (
            qs.filter(type="expense").values("category__name").order_by().annotate(total=Sum("amount")).order_by("-total")
        )
        for r in totals:
            summary.append([r["category__name"] or "Uncategorized", float(r["total"])])
        for r in summary.iter_rows(min_row=2, min_col=2, max_col=2):
            r[0].number_format = "#,##0.00"
        summary.column_dimensions["A"].width = 28
        summary.column_dimensions["B"].width = 16

        stream = io.BytesIO()
        wb.save(stream)
        response = HttpResponse(
            stream.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="transactions-{label}.xlsx"'
        return response
