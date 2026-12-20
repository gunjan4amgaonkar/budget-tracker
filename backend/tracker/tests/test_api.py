"""End-to-end API tests. Run with:  python manage.py test tracker"""
import csv
import io
import unittest
from pathlib import Path

try:
    import rest_framework  # noqa: F401
except ImportError:  # lets `unittest discover` skip this file when Django isn't installed
    raise unittest.SkipTest("Django REST framework is not installed")

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

SAMPLES = Path(__file__).resolve().parents[3] / "samples"


class ApiFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "tester", "password": "Str0ng-pass-123"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.sbi = self.client.post("/api/accounts/", {"name": "SBI", "kind": "bank"}, format="json").json()["id"]
        self.hdfc = self.client.post("/api/accounts/", {"name": "HDFC", "kind": "bank"}, format="json").json()["id"]

    def upload(self, filename, account, password=None):
        payload = {"file": SimpleUploadedFile(filename, (SAMPLES / filename).read_bytes()), "account": account}
        if password:
            payload["password"] = password
        return self.client.post("/api/import/", payload, format="multipart")

    def test_requires_login(self):
        self.assertEqual(APIClient().get("/api/transactions/").status_code, 401)

    def test_new_user_gets_default_categories_and_cash_account(self):
        names = {c["name"] for c in self.client.get("/api/categories/").json()}
        self.assertIn("Food & Dining", names)
        self.assertIn("Cash", {a["name"] for a in self.client.get("/api/accounts/").json()})

    def test_import_and_reimport_skips_duplicates(self):
        first = self.upload("sbi_style.csv", self.sbi)
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(first.data["imported"], 32)
        again = self.upload("sbi_style.csv", self.sbi)
        self.assertEqual(again.data["imported"], 0)
        self.assertEqual(again.data["duplicates"], 32)

    def test_same_statement_in_table_pdf_matches_csv_rows(self):
        self.assertEqual(self.upload("bank_statement_table.pdf", self.sbi).data["imported"], 32)

    def test_wrong_pdf_password_is_reported(self):
        r = self.upload("bank_statement_protected.pdf", self.sbi)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["code"], "password")
        self.assertEqual(self.upload("bank_statement_protected.pdf", self.sbi, "test1234").status_code, 201)

    def test_transfer_between_own_accounts_is_not_spending(self):
        self.upload("sbi_style.csv", self.sbi)
        second = self.upload("hdfc_style.csv", self.hdfc)
        self.assertEqual(second.data["transfers_marked"], 1)
        s = self.client.get("/api/summary/", {"month": "2026-12"}).json()
        self.assertEqual(s["transfers_out"], 5000.0)
        self.assertEqual(s["transfers_in"], 5000.0)
        names = {a["name"]: a for a in s["by_account"]}
        self.assertGreater(names["SBI"]["spent"], 0)
        self.assertEqual(len(self.client.get("/api/transactions/", {"type": "transfer"}).json()["results"]), 2)

    def test_changing_category_teaches_similar_transactions(self):
        self.upload("sbi_style.csv", self.sbi)
        cats = {c["name"]: c["id"] for c in self.client.get("/api/categories/").json()}
        swiggy = self.client.get("/api/transactions/", {"search": "SWIGGY"}).json()["results"]
        if not swiggy:
            self.skipTest("no SWIGGY rows in this sample")
        r = self.client.patch(f"/api/transactions/{swiggy[0]['id']}/",
                              {"category": cats["Entertainment"], "apply_to_similar": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["applied_count"], len(swiggy) - 1)

    def test_manual_cash_expense_and_budget_status(self):
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        r = self.client.post("/api/transactions/", {"account": cash, "date": "2026-12-05", "description": "Swiggy lunch",
                                                    "amount": "250.00", "type": "expense"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["category_name"], "Food & Dining")
        food = r.data["category"]
        self.client.post("/api/budgets/", {"category": food, "monthly_limit": "1000"}, format="json")
        status = self.client.get("/api/budgets/status/", {"month": "2026-12"}).json()["budgets"][0]
        self.assertEqual(status["spent"], 250.0)
        self.assertEqual(status["percent"], 25.0)

    def test_users_cannot_see_each_others_data(self):
        self.upload("sbi_style.csv", self.sbi)
        other = APIClient()
        r = other.post("/api/auth/register/", {"username": "other", "password": "An0ther-pass-456"}, format="json")
        other.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.assertEqual(other.get("/api/transactions/").json()["count"], 0)

    def test_bulk_endpoint_for_sms_client(self):
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        body = {"account": cash, "transactions": [
            {"date": "2026-12-01", "description": "UPI-ZOMATO", "amount": 349, "direction": "debit"}]}
        r = self.client.post("/api/transactions/bulk/", body, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["imported"], 1)
        self.assertEqual(self.client.post("/api/transactions/bulk/", body, format="json").data["imported"], 0)


class DemoAndDashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "demo", "password": "Str0ng-pass-123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])

    def test_demo_data_can_be_loaded_once_and_removed(self):
        self.assertFalse(self.client.get("/api/demo/").json()["loaded"])
        first = self.client.post("/api/demo/")
        self.assertEqual(first.status_code, 201)
        self.assertGreater(first.data["added"], 50)
        again = self.client.post("/api/demo/")
        self.assertEqual(again.data["added"], 0)  # never doubled
        names = {a["name"] for a in self.client.get("/api/accounts/").json()}
        self.assertIn("HDFC Savings (Demo)", names)
        self.assertIn("Cash", names)

        removed = self.client.delete("/api/demo/")
        self.assertEqual(removed.status_code, 200)
        self.assertEqual(self.client.get("/api/transactions/").json()["count"], 0)
        names = {a["name"] for a in self.client.get("/api/accounts/").json()}
        self.assertEqual(names, {"Cash"})  # the user's own account is untouched

    def test_removing_demo_keeps_the_users_own_transactions(self):
        self.client.post("/api/demo/")
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        r = self.client.post("/api/transactions/", {"account": cash, "date": "2026-01-05", "amount": "50.00",
                                                     "description": "tea", "type": "expense"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.client.delete("/api/demo/")
        self.assertEqual(self.client.get("/api/transactions/").json()["count"], 1)

    def test_summary_has_comparison_merchants_and_counts(self):
        self.client.post("/api/demo/")
        s = self.client.get("/api/summary/").json()
        self.assertGreater(s["expense"], 0)
        self.assertIn("expense", s["previous"])
        self.assertTrue(s["top_merchants"])
        self.assertEqual(s["top_merchants"], sorted(s["top_merchants"], key=lambda m: -m["total"]))
        self.assertGreater(s["counts"]["transactions"], 50)
        # sample data now includes a few sample budgets so the alerts have something to show
        self.assertEqual(s["counts"]["budgets"], 4)
        # the transfer pair between own accounts must not count as spending or income
        self.assertGreater(s["transfers_out"], 0)

    def test_previous_month_wraps_over_january(self):
        r = self.client.get("/api/summary/?month=2026-01")
        self.assertEqual(r.json()["previous"]["month"], "2025-12")

    def test_new_user_summary_is_empty_but_valid(self):
        s = self.client.get("/api/summary/").json()
        self.assertEqual(s["counts"], {"transactions": 0, "budgets": 0})
        self.assertEqual(s["top_merchants"], [])

    def test_demo_needs_login(self):
        self.assertEqual(APIClient().post("/api/demo/").status_code, 401)


class SmartFeatureTests(TestCase):
    """Goals, bills, alerts and export."""

    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "smart", "password": "Str0ng-pass-123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.month = timezone.localdate().strftime("%Y-%m")

    def csv_rows(self, query):
        r = self.client.get("/api/export/?" + query)
        self.assertEqual(r.status_code, 200, r.content)
        return list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))

    # ----- goals
    def test_goal_progress_is_calculated(self):
        r = self.client.post("/api/goals/", {"name": "Laptop", "target_amount": "60000", "saved_amount": "15000",
                                              "deadline": "2099-01-01"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        goal = r.json()
        self.assertEqual(goal["percent"], 25)
        self.assertEqual(float(goal["remaining"]), 45000)
        self.assertFalse(goal["done"])
        self.assertGreater(goal["monthly_needed"], 0)

        done = self.client.patch(f"/api/goals/{goal['id']}/", {"saved_amount": "60000"}, format="json").json()
        self.assertTrue(done["done"])
        self.assertEqual(done["percent"], 100)

        self.assertEqual(self.client.delete(f"/api/goals/{goal['id']}/").status_code, 204)
        self.assertEqual(self.client.get("/api/goals/").json(), [])

    def test_goal_validation(self):
        bad = self.client.post("/api/goals/", {"name": "x", "target_amount": "0"}, format="json")
        self.assertEqual(bad.status_code, 400)
        bad = self.client.post("/api/goals/", {"name": "x", "target_amount": "100", "saved_amount": "-5"}, format="json")
        self.assertEqual(bad.status_code, 400)

    def test_goals_are_private(self):
        self.client.post("/api/goals/", {"name": "Mine", "target_amount": "100"}, format="json")
        other = APIClient()
        r = other.post("/api/auth/register/", {"username": "other", "password": "Str0ng-pass-123"}, format="json")
        other.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.assertEqual(other.get("/api/goals/").json(), [])

    # ----- demo data carries budgets and goals too
    def test_demo_adds_and_removes_budgets_and_goals(self):
        self.client.post("/api/demo/")
        self.assertEqual(len(self.client.get("/api/goals/").json()), 3)
        self.assertGreaterEqual(len(self.client.get("/api/budgets/").json()), 3)
        self.client.delete("/api/demo/")
        self.assertEqual(self.client.get("/api/goals/").json(), [])
        self.assertEqual(self.client.get("/api/budgets/").json(), [])

    def test_a_goal_the_user_edited_survives_removing_demo_data(self):
        self.client.post("/api/demo/")
        goal = self.client.get("/api/goals/").json()[0]
        self.client.patch(f"/api/goals/{goal['id']}/", {"saved_amount": "20000"}, format="json")
        self.client.delete("/api/demo/")
        left = self.client.get("/api/goals/").json()
        self.assertEqual([g["id"] for g in left], [goal["id"]])

    # ----- bills and alerts
    def test_recurring_bills_are_found_in_demo_data(self):
        self.client.post("/api/demo/")
        data = self.client.get("/api/recurring/").json()
        names = {i["name"] for i in data["items"]}
        self.assertTrue({"Hostel Rent", "Netflix", "Jio Prepaid", "Groww Sip"} <= names, names)
        self.assertGreaterEqual(data["monthly_total"], 6500 + 199 + 299 + 1000)
        self.assertEqual(data["yearly_total"], round(data["monthly_total"] * 12, 2))

    def test_alerts_warn_about_the_over_budget_category(self):
        self.client.post("/api/demo/")
        data = self.client.get("/api/alerts/").json()
        self.assertEqual(data["count"], len(data["alerts"]))
        self.assertIn("over", [a["level"] for a in data["alerts"]])

    def test_new_user_has_no_alerts_or_bills(self):
        self.assertEqual(self.client.get("/api/alerts/").json(), {"alerts": [], "count": 0})
        self.assertEqual(self.client.get("/api/recurring/").json()["items"], [])

    # ----- filters and export
    def test_amount_filters(self):
        self.client.post("/api/demo/")
        results = self.client.get("/api/transactions/?min_amount=1000&max_amount=3000").json()["results"]
        self.assertTrue(results)
        for t in results:
            self.assertTrue(1000 <= float(t["amount"]) <= 3000, t)

    def test_csv_export_matches_the_list(self):
        self.client.post("/api/demo/")
        query = f"month={self.month}&type=expense"
        rows = self.csv_rows(query)
        self.assertEqual(rows[0], ["Date", "Account", "Description", "Category", "Type", "Money out", "Money in"])
        listed = self.client.get(f"/api/transactions/?{query}").json()["count"]
        self.assertEqual(len(rows) - 1, listed)
        self.assertTrue(all(r[5] for r in rows[1:]))  # expenses are all "money out"

    def test_export_respects_filters(self):
        self.client.post("/api/demo/")
        everything = self.csv_rows("")
        big = self.csv_rows("min_amount=2000")
        self.assertLess(len(big), len(everything))

    def test_xlsx_export_opens(self):
        from openpyxl import load_workbook

        self.client.post("/api/demo/")
        r = self.client.get(f"/api/export/?fmt=xlsx&month={self.month}")
        self.assertEqual(r.status_code, 200)
        wb = load_workbook(io.BytesIO(r.content))
        self.assertEqual(wb.sheetnames, ["Transactions", "Spending by category"])
        self.assertGreater(wb["Transactions"].max_row, 5)

    def test_export_cannot_run_a_formula(self):
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        self.client.post("/api/transactions/", {"account": cash, "date": f"{self.month}-02", "amount": "10",
                                                 "description": "=HYPERLINK(\"http://x\")", "type": "expense"}, format="json")
        rows = self.csv_rows("")
        self.assertTrue(rows[1][2].startswith("'="), rows[1])

    def test_export_needs_login(self):
        self.assertEqual(APIClient().get("/api/export/").status_code, 401)


class ForgotPasswordTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "Riya", "password": "Str0ng-pass-123"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.code = r.data["recovery_code"]
        self.access = r.data["access"]

    def forgot(self, **kw):
        body = {"username": "riya", "code": self.code, "new_password": "Brand-new-pass-77"}
        body.update(kw)
        return APIClient().post("/api/auth/forgot/", body, format="json")

    def test_register_returns_a_code_and_the_logged_in_user_can_read_it_again(self):
        self.assertRegex(self.code, r"^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$")
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION="Bearer " + self.access)
        self.assertEqual(c.get("/api/auth/recovery-code/").json()["code"], self.code)
        self.assertEqual(APIClient().get("/api/auth/recovery-code/").status_code, 401)

    def test_reset_with_the_right_code_sets_the_new_password(self):
        r = self.forgot(code=self.code.lower().replace("-", " "))  # case, spaces and dashes do not matter
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("access", r.data)
        self.assertNotEqual(r.data["recovery_code"], self.code)
        ok = APIClient().post("/api/auth/login/", {"username": "Riya", "password": "Brand-new-pass-77"}, format="json")
        self.assertEqual(ok.status_code, 200)
        old = APIClient().post("/api/auth/login/", {"username": "Riya", "password": "Str0ng-pass-123"}, format="json")
        self.assertEqual(old.status_code, 401)

    def test_a_code_works_only_once(self):
        self.assertEqual(self.forgot().status_code, 200)
        self.assertEqual(self.forgot(new_password="Another-pass-88").status_code, 400)

    def test_wrong_code_or_unknown_user_gets_the_same_message(self):
        a = self.forgot(code="AAAA-BBBB-CCCC-DDDD")
        b = self.forgot(username="nobody")
        self.assertEqual((a.status_code, b.status_code), (400, 400))
        self.assertEqual(a.json()["detail"], b.json()["detail"])

    def test_weak_new_password_is_refused_and_keeps_the_code_valid(self):
        self.assertEqual(self.forgot(new_password="12345678").status_code, 400)
        self.assertEqual(self.forgot().status_code, 200)

    def test_guessing_is_locked_after_five_wrong_tries(self):
        for _ in range(5):
            self.assertEqual(self.forgot(code="AAAA-BBBB-CCCC-DDDD").status_code, 400)
        self.assertEqual(self.forgot().status_code, 429)


class AssistantChatTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "chatty", "password": "Str0ng-pass-123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])

    def chat(self, **body):
        return self.client.post("/api/assistant/chat/", body, format="json")

    def test_needs_login(self):
        self.assertEqual(APIClient().post("/api/assistant/chat/", {"message": "hi"}, format="json").status_code, 401)

    def test_says_so_when_the_key_is_missing(self):
        with self.settings(GEMINI_API_KEY=""):
            r = self.chat(message="hi")
        self.assertEqual(r.status_code, 503)
        self.assertIn("GEMINI_API_KEY", r.json()["detail"])

    def test_rejects_empty_and_very_long_messages(self):
        with self.settings(GEMINI_API_KEY="test-key"):
            self.assertEqual(self.chat(message="   ").status_code, 400)
            self.assertEqual(self.chat(message="x" * 501).status_code, 400)

    def test_returns_the_reply_and_sends_facts_without_raw_descriptions(self):
        from unittest import mock

        seen = {}

        def fake_ask(key, model, system, history, message, declarations, impls, transport=None):
            seen.update(system=system, history=history, message=message, tools=sorted(impls))
            return "Hello from Noto"

        with self.settings(GEMINI_API_KEY="test-key"), mock.patch("tracker.views.ai.ask", fake_ask):
            r = self.chat(message="Can I afford ₹500?", history=[
                {"role": "assistant", "text": "stray first turn"}, {"role": "user", "text": "hi"}, {"role": "assistant", "text": "hey"},
                {"role": "system", "text": "ignored"},
            ])
        self.assertEqual((r.status_code, r.json()["reply"]), (200, "Hello from Noto"))
        self.assertEqual(seen["tools"], ["can_afford", "goal_eta"])
        self.assertEqual([h["role"] for h in seen["history"]], ["user", "assistant"])  # starts with the user, bad roles dropped
        self.assertIn("FACTS (JSON)", seen["system"])

    def test_friendly_errors_pass_through(self):
        from unittest import mock

        def broken(*a, **k):
            raise __import__("tracker.ai", fromlist=["AssistantError"]).AssistantError("Busy, try later.", 429)

        with self.settings(GEMINI_API_KEY="test-key"), mock.patch("tracker.views.ai.ask", broken):
            r = self.chat(message="hi")
        self.assertEqual((r.status_code, r.json()["detail"]), (429, "Busy, try later."))
